# bot/qt-altin.json üretici: qtmath'in (github.com/51bodila/quant-trading-math, MIT) KENDİ çıktısı → bot/qt.test.mjs JS taşımasını bununla sınar.
# Kullanım: python3 -E tools/qt-altin.py <qtmath paketinin bulunduğu klasör>   (numpy + scipy gerekir; canlı bot Python kullanmaz)
import sys, json
sys.path.insert(0, sys.argv[1])
import numpy as np
from scipy import stats
import qtmath as q
from qtmath import level10_research_ml as L10, level02_statistics as L02, level08_portfolio_risk as L08
rng = np.random.default_rng(7)
r1 = (rng.standard_t(4, 300) * 0.012 + 0.0004).tolist()
r2 = np.concatenate([rng.normal(0.001, 0.008, 150), rng.normal(-0.002, 0.025, 60), rng.normal(0.0008, 0.009, 150)]).tolist()
eq = (500000 * np.cumprod(1 + np.array(r1))).tolist()
P = [[0.97, 0.03], [0.08, 0.92]]; mu = [-0.002, 0.001]; sd = [0.025, 0.009]
fit = L10.fit_gaussian_hmm(r2, 2, 200, 0)
o = {
  "kaynak": "qtmath " + getattr(q, "__version__", "?") + " (51bodila/quant-trading-math)",
  "r1": r1, "r2": r2, "eq": eq, "P": P, "mu": mu, "sd": sd,
  "ncdf": [[x, float(stats.norm.cdf(x))] for x in [-6, -3.2, -1.645, -0.3, 0, 0.7, 1.96, 2.5, 4.1]],
  "nppf": [[p, float(stats.norm.ppf(p))] for p in [1e-9, 0.001, 0.02, 0.0243, 0.1, 0.5, 0.9, 0.98, 0.999, 1 - 1e-9]],
  "emax": [[n, s, L10.expected_max_sharpe(n, s)] for n, s in [(1, 0.05), (2, 0.05), (10, 0.1), (60, 0.043), (1000, 0.02)]],
  "psr": [[a, b, n, sk, ku, L10.probabilistic_sharpe_ratio(a, b, n, sk, ku)] for a, b, n, sk, ku in [(0.1, 0, 252, 0, 3), (0.05, 0.02, 500, -0.8, 7.5), (-0.03, 0, 100, 0.4, 4)]],
  "dsr": [[a, t, s, n, sk, ku, L10.deflated_sharpe_ratio(a, t, s, n, sk, ku)] for a, t, s, n, sk, ku in [(0.12, 50, 0.05, 500, 0, 3), (0.08, 60, 0.0632, 250, -0.5, 6)]],
  "tauto": [L02.sharpe_t_stat_autocorr(r1), L02.sharpe_t_stat_autocorr(r2, 5)],
  "reqN": [[s, t, L02.required_sample_size(s, t)] for s, t in [(1.2, 0.1), (0.02, 0.001)]],
  "kelly": [[p, b, q.kelly_fraction(p, b)] for p, b in [(0.55, 1.0), (0.45, 2.0), (0.3, 1.5)]],
  "sharpe": [L08.sharpe_ratio(r1), L08.annualize_sharpe(L08.sharpe_ratio(r1))],
  "maxdd": L08.max_drawdown(eq),
  "mom": [float(stats.skew(r1)), float(stats.kurtosis(r1, fisher=False))],
  "stat": L10.stationary_distribution(P).tolist(),
  "filt": L10.hmm_filter(r2, P, mu, sd).tolist(),
  "fit": {"P": fit[0].tolist(), "mu": fit[1].tolist(), "sd": fit[2].tolist(), "ll": fit[3]},
}
json.dump(o, open(sys.argv[2] if len(sys.argv) > 2 else "bot/qt-altin.json", "w"))
print("✓ altın değerler yazıldı")
