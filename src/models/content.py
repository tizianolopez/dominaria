"""Semantic content similarity (B_sem) and IGDB community graph (B_graph) for DOMINARIA.

Guarantees 100% coverage of every retro and console-exclusive game in the catalog — even
when a game has zero Steam or Amazon collaborative reviews.

  - B_sem combines:
      1. Dense text embeddings over game descriptions/storylines/themes/keywords
         (using local ONNX `fastembed`, with automatic TF-IDF fallback if unavailable).
      2. Structured metadata TF-IDF cosine similarity (genres, themes, keywords,
         franchises, developers, game_modes, player_perspectives).
  - B_graph encodes IGDB's curated `similar_games` community links symmetrically with
    degree normalization so massive hubs don't drown niche classics.
"""
from __future__ import annotations

import logging
import re
from typing import Any, Iterable, List, Optional, Sequence, Tuple

import numpy as np
import pandas as pd
import scipy.sparse as sp
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize

logger = logging.getLogger(__name__)

_TOKEN_RE = re.compile(r"[^a-z0-9]+")


def _as_list(val: Any) -> List[str]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return []
    if isinstance(val, (list, tuple, np.ndarray)):
        return [str(x).strip() for x in val if x is not None and str(x).strip()]
    text = str(val).strip()
    return [text] if text else []


def _slug_token(prefix: str, value: str) -> str:
    clean = _TOKEN_RE.sub("_", value.lower()).strip("_")
    return f"{prefix}_{clean}" if clean else ""


def build_text_documents(catalogue_df: pd.DataFrame) -> List[str]:
    """Compose a rich semantic description per game for text embedding."""
    docs: List[str] = []
    for row in catalogue_df.itertuples(index=False):
        parts: List[str] = [str(getattr(row, "name", "") or "")]
        genres = _as_list(getattr(row, "genres", None))
        themes = _as_list(getattr(row, "themes", None))
        keywords = _as_list(getattr(row, "keywords", None))[:15]
        franchises = _as_list(getattr(row, "franchises", None))
        devs = _as_list(getattr(row, "developers", None))
        modes = _as_list(getattr(row, "game_modes", None))
        persp = _as_list(getattr(row, "player_perspectives", None))
        summary = str(getattr(row, "summary", "") or "").strip()
        storyline = str(getattr(row, "storyline", "") or "").strip()

        if genres:
            parts.append("Genres: " + ", ".join(genres))
        if themes:
            parts.append("Themes: " + ", ".join(themes))
        if franchises:
            parts.append("Series: " + ", ".join(franchises))
        if devs:
            parts.append("Studio: " + ", ".join(devs))
        if modes:
            parts.append("Modes: " + ", ".join(modes))
        if persp:
            parts.append("Perspective: " + ", ".join(persp))
        if keywords:
            parts.append("Tags: " + ", ".join(keywords))
        if summary:
            parts.append(summary[:320])
        elif storyline:
            parts.append(storyline[:320])
        docs.append(" | ".join(p for p in parts if p))
    return docs


def build_metadata_matrix(catalogue_df: pd.DataFrame) -> sp.csr_matrix:
    """Build weighted L2-normalized sparse metadata feature matrix across structured IGDB fields."""
    # Field repetition acts as clean relative feature importance before TF-IDF & L2 norm.
    field_weights: Sequence[Tuple[str, str, int]] = (
        ("genres", "g", 3),
        ("themes", "t", 3),
        ("franchises", "f", 2),
        ("developers", "d", 2),
        ("game_modes", "m", 2),
        ("player_perspectives", "p", 2),
        ("keywords", "k", 1),
    )
    docs: List[str] = []
    for row in catalogue_df.itertuples(index=False):
        tokens: List[str] = []
        for col, prefix, repeat in field_weights:
            for item in _as_list(getattr(row, col, None)):
                tok = _slug_token(prefix, item)
                if tok:
                    tokens.extend([tok] * repeat)
        docs.append(" ".join(tokens))

    if not any(docs):
        return sp.csr_matrix((len(catalogue_df), 1), dtype=np.float32)

    vec = TfidfVectorizer(
        lowercase=False,
        token_pattern=r"[^\s]+",
        min_df=1,
        sublinear_tf=True,
        dtype=np.float32,
    )
    X = vec.fit_transform(docs)
    return normalize(X, norm="l2", axis=1).tocsr()


def encode_text_embeddings(
    documents: Sequence[str],
    model_name: str = "BAAI/bge-small-en-v1.5",
    use_neural: bool = True,
    cache_path: Optional[str] = None,
) -> np.ndarray | sp.csr_matrix:
    """Encode game descriptions using fastembed (ONNX) when enabled, else TF-IDF fallback.

    Sorts documents by length before batching (batch_size=64) to minimize transformer
    padding waste on CPU (~8-10x faster), logs progress, and optionally caches vectors.
    """
    if not documents:
        return np.zeros((0, 1), dtype=np.float32)

    if use_neural:
        try:
            import hashlib
            from pathlib import Path

            from fastembed import TextEmbedding

            doc_list = list(documents)
            sig = hashlib.md5(
                (model_name + "|" + str(len(doc_list)) + "|" + doc_list[0][:80] + "|" + doc_list[-1][:80]).encode("utf-8")
            ).hexdigest()
            cpath = Path(cache_path) if cache_path else None
            if cpath and cpath.exists():
                cached = np.load(cpath, allow_pickle=False)
                if str(cached.get("sig", "")) == sig and cached["vecs"].shape[0] == len(doc_list):
                    logger.info("Loaded cached text embeddings from %s (%s)", cpath, cached["vecs"].shape)
                    return cached["vecs"].astype(np.float32, copy=False)

            logger.info("Encoding %d games with fastembed (%s)...", len(doc_list), model_name)
            embedder = TextEmbedding(model_name=model_name)

            # Length-sorted batching avoids padding short game blurbs up to 512 tokens.
            order = sorted(range(len(doc_list)), key=lambda i: len(doc_list[i]))
            sorted_docs = [doc_list[i] for i in order]
            batch_size = 64
            chunks: List[np.ndarray] = []
            for start in range(0, len(sorted_docs), batch_size):
                batch = sorted_docs[start : start + batch_size]
                batch_vecs = np.vstack(list(embedder.embed(batch, batch_size=batch_size))).astype(
                    np.float32, copy=False
                )
                chunks.append(batch_vecs)
                done = min(start + batch_size, len(sorted_docs))
                if done % 2048 < batch_size or done == len(sorted_docs):
                    logger.info("Embedded %d / %d games...", done, len(sorted_docs))

            sorted_vecs = np.vstack(chunks)
            vecs = np.empty_like(sorted_vecs)
            vecs[order] = sorted_vecs
            norms = np.linalg.norm(vecs, axis=1, keepdims=True)
            norms[norms == 0] = 1.0
            vecs = vecs / norms

            if cpath:
                cpath.parent.mkdir(parents=True, exist_ok=True)
                np.savez_compressed(cpath, vecs=vecs.astype(np.float16), sig=np.array(sig))
                logger.info("Cached text embeddings to %s", cpath)
            return vecs
        except Exception as exc:
            logger.warning("fastembed unavailable (%s); falling back to TF-IDF text vectors.", exc)

    vec = TfidfVectorizer(
        max_features=25_000,
        ngram_range=(1, 2),
        stop_words="english",
        sublinear_tf=True,
        dtype=np.float32,
    )
    X = vec.fit_transform(documents)
    return normalize(X, norm="l2", axis=1).tocsr()


def topk_cosine_similarity(
    vectors: np.ndarray | sp.csr_matrix,
    k: int = 120,
    min_sim: float = 0.05,
    chunk_size: int = 1024,
) -> sp.csr_matrix:
    """Compute exact row-wise top-K cosine similarity (zero diagonal) in RAM-safe chunks."""
    n = vectors.shape[0]
    if n == 0 or k <= 0:
        return sp.csr_matrix((n, n), dtype=np.float32)
    k_eff = min(int(k), max(n - 1, 0))
    if k_eff == 0:
        return sp.csr_matrix((n, n), dtype=np.float32)

    is_sparse = sp.issparse(vectors)
    rows_all: List[np.ndarray] = []
    cols_all: List[np.ndarray] = []
    vals_all: List[np.ndarray] = []

    for start in range(0, n, chunk_size):
        end = min(start + chunk_size, n)
        if is_sparse:
            sims = (vectors[start:end] @ vectors.T).toarray().astype(np.float32, copy=False)
        else:
            sims = (vectors[start:end] @ vectors.T).astype(np.float32, copy=False)

        # Mask self-similarity on the diagonal.
        local_idx = np.arange(end - start)
        sims[local_idx, start + local_idx] = -1.0

        if k_eff < n:
            top_cols = np.argpartition(sims, n - k_eff, axis=1)[:, n - k_eff :]
            top_vals = np.take_along_axis(sims, top_cols, axis=1)
        else:
            top_cols = np.broadcast_to(np.arange(n, dtype=np.int32)[None, :], sims.shape)
            top_vals = sims

        row_ids = np.broadcast_to(np.arange(start, end, dtype=np.int32)[:, None], top_cols.shape)
        mask = top_vals >= min_sim
        if np.any(mask):
            rows_all.append(row_ids[mask].astype(np.int32))
            cols_all.append(top_cols[mask].astype(np.int32))
            vals_all.append(top_vals[mask].astype(np.float32))

    if not rows_all:
        return sp.csr_matrix((n, n), dtype=np.float32)
    mat = sp.csr_matrix(
        (np.concatenate(vals_all), (np.concatenate(rows_all), np.concatenate(cols_all))),
        shape=(n, n),
        dtype=np.float32,
    )
    mat.eliminate_zeros()
    return mat


def _prune_rows_topk(mat: sp.csr_matrix, k: int) -> sp.csr_matrix:
    """Keep the top-k largest positive entries per row of a CSR matrix."""
    mat = mat.tocsr()
    n = mat.shape[0]
    rows_out: List[np.ndarray] = []
    cols_out: List[np.ndarray] = []
    vals_out: List[np.ndarray] = []

    for i in range(n):
        start, end = mat.indptr[i], mat.indptr[i + 1]
        if start == end:
            continue
        c = mat.indices[start:end]
        v = mat.data[start:end]
        if len(v) > k:
            pick = np.argpartition(v, len(v) - k)[len(v) - k :]
            c = c[pick]
            v = v[pick]
        rows_out.append(np.full(len(v), i, dtype=np.int32))
        cols_out.append(c.astype(np.int32, copy=False))
        vals_out.append(v.astype(np.float32, copy=False))

    if not rows_out:
        return sp.csr_matrix(mat.shape, dtype=np.float32)
    pruned = sp.csr_matrix(
        (np.concatenate(vals_out), (np.concatenate(rows_out), np.concatenate(cols_out))),
        shape=mat.shape,
        dtype=np.float32,
    )
    pruned.eliminate_zeros()
    return pruned


def build_semantic_matrix(
    catalogue_df: pd.DataFrame,
    *,
    model_name: str = "BAAI/bge-small-en-v1.5",
    topk_neighbors: int = 120,
    text_weight: float = 0.55,
    metadata_weight: float = 0.45,
    use_neural: bool = True,
    cache_path: Optional[str] = None,
) -> sp.csr_matrix:
    """Build combined semantic similarity matrix `B_sem` (n_games x n_games, CSR float32)."""
    n = len(catalogue_df)
    if n == 0:
        return sp.csr_matrix((0, 0), dtype=np.float32)

    docs = build_text_documents(catalogue_df)
    text_vecs = encode_text_embeddings(
        docs, model_name=model_name, use_neural=use_neural, cache_path=cache_path
    )
    B_text = topk_cosine_similarity(text_vecs, k=topk_neighbors, min_sim=0.05)

    meta_vecs = build_metadata_matrix(catalogue_df)
    B_meta = topk_cosine_similarity(meta_vecs, k=topk_neighbors, min_sim=0.05)

    total_w = text_weight + metadata_weight
    tw = text_weight / total_w if total_w > 0 else 0.5
    mw = metadata_weight / total_w if total_w > 0 else 0.5
    blended = (tw * B_text + mw * B_meta).tocsr().astype(np.float32)
    blended.setdiag(0.0)
    blended.eliminate_zeros()
    return _prune_rows_topk(blended, topk_neighbors)


def build_graph_matrix(
    catalogue_df: pd.DataFrame,
    *,
    topk_neighbors: int = 60,
) -> sp.csr_matrix:
    """Build symmetric degree-normalized adjacency matrix `B_graph` from IGDB `similar_ids`."""
    n = len(catalogue_df)
    if n == 0:
        return sp.csr_matrix((0, 0), dtype=np.float32)

    id_to_idx = {int(gid): i for i, gid in enumerate(catalogue_df["igdb_id"].to_numpy(dtype=np.int64))}
    rows: List[int] = []
    cols: List[int] = []

    if "similar_ids" in catalogue_df.columns:
        for i, sim_list in enumerate(catalogue_df["similar_ids"]):
            if sim_list is None or (isinstance(sim_list, float) and np.isnan(sim_list)):
                continue
            if not isinstance(sim_list, Iterable) or isinstance(sim_list, (str, bytes)):
                continue
            for target_id in sim_list:
                j = id_to_idx.get(int(target_id))
                if j is not None and j != i:
                    rows.append(i)
                    cols.append(j)
                    # Bidirectional signal: mutual links naturally get 2x weight after sum_duplicates.
                    rows.append(j)
                    cols.append(i)

    if not rows:
        return sp.csr_matrix((n, n), dtype=np.float32)

    A = sp.csr_matrix(
        (np.ones(len(rows), dtype=np.float32), (rows, cols)),
        shape=(n, n),
        dtype=np.float32,
    )
    A.sum_duplicates()
    A.setdiag(0.0)
    A.eliminate_zeros()

    # Symmetric D^{-1/2} A D^{-1/2} normalization so hub games don't overpower niche gems.
    deg = np.asarray(A.sum(axis=1)).ravel()
    inv_sqrt = np.zeros_like(deg, dtype=np.float32)
    nonzero = deg > 0
    inv_sqrt[nonzero] = 1.0 / np.sqrt(deg[nonzero])
    D = sp.diags(inv_sqrt)
    normed = (D @ A @ D).tocsr().astype(np.float32)
    return _prune_rows_topk(normed, topk_neighbors)
