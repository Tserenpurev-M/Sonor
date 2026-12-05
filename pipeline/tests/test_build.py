from build import pct_rank


def test_pct_rank_ties_and_range():
    r = pct_rank({"a": 1, "b": 2, "c": 2, "d": 10})
    assert r["a"] == 0 and r["d"] == 100 and r["b"] == r["c"] == 50
