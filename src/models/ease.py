"""EASE^R collaborative item-to-item autoencoder (Steck, 2019) for DOMINARIA.

Closed-form solution:
    G = X^T X + lambda * I
    P = G^{-1}                    (Cholesky factorisation)
    B_ij = -P_ij / P_jj           with diag(B) = 0

Runs natively on CPU using pure NumPy + SciPy LAPACK (`cho_factor` / `cho_solve`)
with zero PyTorch runtime dependency — avoiding Windows DLL pitfalls while keeping
exact numerical accuracy and optional top-K sparse pruning.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd
import scipy.linalg as sla
import scipy.sparse as sp


def _prune_columns_topk(B: np.ndarray, k: int) -> sp.csr_matrix:
    """Keep the k largest |B_ij| entries in each column j (matching EASE scoring x @ B)."""
    n = B.shape[0]
    if k >= n:
        mat = sp.csr_matrix(B.astype(np.float32, copy=False))
        mat.eliminate_zeros()
        return mat

    rows_parts = []
    cols_parts = []
    vals_parts = []
    block_size = 1024
    for start in range(0, n, block_size):
        end = min(start + block_size, n)
        block = B[:, start:end]
        abs_block = np.abs(block)
        # Partition along axis=0 to locate the top-k rows per column quickly.
        part_idx = np.argpartition(abs_block, n - k, axis=0)[n - k :, :]
        part_vals = np.take_along_axis(block, part_idx, axis=0)
        col_grid = np.broadcast_to(np.arange(start, end, dtype=np.int32)[None, :], part_idx.shape)
        rows_parts.append(part_idx.reshape(-1).astype(np.int32))
        cols_parts.append(col_grid.reshape(-1))
        vals_parts.append(part_vals.reshape(-1).astype(np.float32))

    pruned = sp.csr_matrix(
        (np.concatenate(vals_parts), (np.concatenate(rows_parts), np.concatenate(cols_parts))),
        shape=(n, n),
        dtype=np.float32,
    )
    pruned.eliminate_zeros()
    return pruned


@dataclass
class EASERecommender:
    """Closed-form EASE^R item-to-item collaborative model over `game_id`s."""

    l2_reg: float = 500.0
    topk_neighbors: Optional[int] = 120
    implicit_min_rating: Optional[float] = None
    idx_to_game: np.ndarray = field(default_factory=lambda: np.array([], dtype=np.int64))
    _B: Optional[sp.csr_matrix] = field(default=None, repr=False)
    fit_info: Dict[str, Any] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if self.l2_reg <= 0:
            raise ValueError(f"l2_reg must be > 0, got {self.l2_reg}")
        if self.topk_neighbors is not None and int(self.topk_neighbors) <= 0:
            raise ValueError(f"topk_neighbors must be > 0 or None, got {self.topk_neighbors}")
        self.l2_reg = float(self.l2_reg)
        self.topk_neighbors = None if self.topk_neighbors is None else int(self.topk_neighbors)

    @property
    def B(self) -> sp.csr_matrix:
        if self._B is None:
            raise RuntimeError("EASERecommender must be fitted before accessing B")
        return self._B

    def build_interaction_matrix(self, interactions_df: pd.DataFrame) -> sp.csr_matrix:
        """Build binary sparse user x game matrix X and sorted `idx_to_game` map."""
        if interactions_df is None or interactions_df.empty:
            raise ValueError("interactions_df cannot be empty")
        missing = {"user_id", "game_id"} - set(interactions_df.columns)
        if missing:
            raise ValueError(f"interactions_df missing required columns: {sorted(missing)}")

        df = interactions_df
        if self.implicit_min_rating is not None:
            if "rating" not in df.columns:
                raise ValueError("implicit_min_rating requires a 'rating' column")
            df = df[df["rating"] >= self.implicit_min_rating]
            if df.empty:
                raise ValueError(f"No rows left with rating >= {self.implicit_min_rating}")

        users = df["user_id"].to_numpy(dtype=np.int64)
        games = df["game_id"].to_numpy(dtype=np.int64)
        uniq_users = np.unique(users)
        uniq_games = np.unique(games)
        self.idx_to_game = uniq_games

        rows = np.searchsorted(uniq_users, users)
        cols = np.searchsorted(uniq_games, games)
        X = sp.csr_matrix(
            (np.ones(len(rows), dtype=np.float32), (rows, cols)),
            shape=(len(uniq_users), len(uniq_games)),
        )
        X.sum_duplicates()
        X.data[:] = 1.0
        return X

    def fit(self, interactions_df: pd.DataFrame) -> "EASERecommender":
        """Fit EASE^R on `(user_id, game_id[, rating])` interactions."""
        X = self.build_interaction_matrix(interactions_df)
        self.fit_matrix(X)
        return self

    def fit_matrix(self, X: sp.csr_matrix) -> "EASERecommender":
        """Fit EASE^R directly from a binary sparse user x item matrix X."""
        n_items = X.shape[1]
        if n_items == 0:
            raise ValueError("Cannot fit EASE^R on 0 items")

        # Sparse Gram product X^T X -> dense matrix (float64 for <= 8k items, float32 above to keep RAM modest).
        dtype = np.float64 if n_items <= 8000 else np.float32
        G = (X.T @ X).toarray().astype(dtype, copy=False)
        diag_idx = np.arange(n_items)
        G[diag_idx, diag_idx] += dtype(self.l2_reg)

        # Cholesky inversion of positive-definite G + lambda * I.
        cho, lower = sla.cho_factor(G, lower=True, overwrite_a=True, check_finite=False)
        eye = np.eye(n_items, dtype=dtype)
        P = sla.cho_solve((cho, lower), eye, overwrite_b=True, check_finite=False)
        del cho

        diag = np.diag(P).copy()
        diag[diag == 0] = 1.0
        B = P / (-diag[None, :])
        B[diag_idx, diag_idx] = 0.0
        del P

        if self.topk_neighbors is not None and self.topk_neighbors < n_items:
            self._B = _prune_columns_topk(B, self.topk_neighbors)
        else:
            mat = sp.csr_matrix(B.astype(np.float32, copy=False))
            mat.eliminate_zeros()
            self._B = mat

        self.fit_info = {
            "n_users": int(X.shape[0]),
            "n_items": int(n_items),
            "l2_reg": self.l2_reg,
            "nnz": int(self._B.nnz),
        }
        return self
