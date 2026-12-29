/* ZeroGreed Institutional Financial Analysis & Valuation Engine
 * Pure, deterministic client/node module powering:
 * - Multi-Horizon CAGR (1Y / 3Y / 5Y / 10Y / Since IPO)
 * - CAPM & WACC Cost of Capital
 * - 8 Valuation Strategies (2-Stage DCF + 5x5 Sensitivity, Reverse DCF, Graham Number,
 *   Graham Growth, Peter Lynch / PEGY, Gordon/H-Model DDM, Residual Income & Justified P/B,
 *   Historical Multiples Valuation) + Composite Fair Value & Margin of Safety
 * - Quality & Forensic Scores (Piotroski F-Score 0-9, Altman Z / Z''-Score, Bank Solvency Radar,
 *   Beneish M-Score, DuPont 5-Step ROE Decomposition, ROIC vs WACC / EVA, Cash Conversion & Sloan Accruals)
 * - AAOIFI Quantitative Financial Ratios Screen
 * - 5-Pillar ZeroGreed Fundamental Score (0-100) + Automated Executive Reasoning
 */
(function (root) {
  "use strict";

  function num(v) {
    if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function round(v, d) {
    const n = num(v);
    if (n === null) return null;
    const p = Math.pow(10, d === undefined ? 2 : d);
    return Math.round(n * p) / p;
  }

  function median(arr) {
    const clean = [];
    for (let i = 0; i < arr.length; i += 1) {
      const n = num(arr[i]);
      if (n !== null) clean.push(n);
    }
    if (!clean.length) return null;
    clean.sort(function (a, b) { return a - b; });
    const mid = Math.floor(clean.length / 2);
    return clean.length % 2 === 1 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
  }

  function calcCagr(latest, earlier, years) {
    const a = num(latest);
    const b = num(earlier);
    if (a === null || b === null || !(years > 0)) return null;
    if (b <= 0 && a > 0) return { turnaround: true, pct: null };
    if (b > 0 && a <= 0) return { turnedNegative: true, pct: null };
    if (b <= 0 || a <= 0) return null;
    const rate = (Math.pow(a / b, 1 / years) - 1) * 100;
    if (!Number.isFinite(rate)) return null;
    return { pct: round(rate, 2), turnaround: false };
  }

  function applyLivePrice(raw, livePrice) {
    if (!raw || typeof raw !== "object") return raw;
    const p = num(livePrice);
    const snap = Object.assign({}, raw.snapshot || {});
    if (p && p > 0) {
      snap.price = p;
      const sh = num(snap.sharesOutstanding);
      if (sh && sh > 0) {
        snap.marketCap = Math.round(p * sh);
        const debt = num(snap.debt) || 0;
        const cash = num(snap.cash) || 0;
        if (raw.companyType !== "bank") {
          snap.enterpriseValue = Math.round(snap.marketCap + debt - cash);
        }
      }
      const eps = num(snap.epsTtm);
      if (eps && eps > 0) snap.pe = round(p / eps, 2);
      const bvps = num(snap.bvps);
      if (bvps && bvps > 0) snap.pb = round(p / bvps, 2);
      const rev = num(snap.revenueTtm);
      if (rev && rev > 0 && snap.marketCap > 0) snap.ps = round(snap.marketCap / rev, 2);
      const fcf = num(snap.fcfTtm);
      if (fcf && fcf > 0 && snap.marketCap > 0) snap.pfcf = round(snap.marketCap / fcf, 2);
      const latestAnn = Array.isArray(raw.annual) && raw.annual.length ? raw.annual[0] : null;
      const annualDps = num(latestAnn && latestAnn.dps);
      if (annualDps && annualDps > 0 && !snap.dividendYield) {
        snap.dividendYield = round((annualDps / p) * 100, 2);
      } else if (annualDps && annualDps > 0 && raw.snapshot && num(raw.snapshot.price) > 0 && num(raw.snapshot.dividendYield) > 0) {
        // Scale live dividend yield proportionally with live price move
        snap.dividendYield = round(raw.snapshot.dividendYield * (raw.snapshot.price / p), 2);
      }
    }
    return Object.assign({}, raw, { snapshot: snap });
  }

  function calcGrowthMatrix(annual) {
    const rows = Array.isArray(annual) ? annual : [];
    const metrics = [
      { key: "revenue", labelAr: "الإيرادات", labelEn: "Revenue" },
      { key: "grossProfit", labelAr: "إجمالي الربح", labelEn: "Gross Profit" },
      { key: "operatingIncome", labelAr: "الربح التشغيلي", labelEn: "Operating Income" },
      { key: "netIncome", labelAr: "صافي الربح", labelEn: "Net Income" },
      { key: "epsDiluted", labelAr: "ربحية السهم (EPS)", labelEn: "Diluted EPS" },
      { key: "fcf", labelAr: "التدفق النقدي الحر", labelEn: "Free Cash Flow" },
      { key: "assets", labelAr: "إجمالي الأصول", labelEn: "Total Assets" },
      { key: "equity", labelAr: "حقوق المساهمين", labelEn: "Total Equity" },
      { key: "dps", labelAr: "التوزيعات للسهم (DPS)", labelEn: "Dividend / Share" },
    ];

    const out = [];
    for (let m = 0; m < metrics.length; m += 1) {
      const def = metrics[m];
      const pts = [];
      for (let i = 0; i < rows.length; i += 1) {
        const v = num(rows[i][def.key]);
        const y = num(rows[i].year);
        if (v !== null && y !== null) pts.push({ year: y, val: v });
      }
      if (pts.length < 2) continue;
      // pts is sorted newest -> oldest
      const latest = pts[0];
      const findBack = function (targetYears) {
        let best = null;
        let bestDiff = Infinity;
        for (let j = 1; j < pts.length; j += 1) {
          const span = latest.year - pts[j].year;
          if (span <= 0) continue;
          const diff = Math.abs(span - targetYears);
          if (diff <= 1 && diff < bestDiff) {
            bestDiff = diff;
            best = { pt: pts[j], span: span };
          }
        }
        return best;
      };
      const oldest = pts[pts.length - 1];
      const maxSpan = latest.year - oldest.year;

      const c1 = findBack(1);
      const c3 = findBack(3);
      const c5 = findBack(5);
      const c10 = findBack(10);

      out.push({
        key: def.key,
        labelAr: def.labelAr,
        labelEn: def.labelEn,
        latestYear: latest.year,
        oldestYear: oldest.year,
        maxSpan: maxSpan,
        y1: c1 ? calcCagr(latest.val, c1.pt.val, c1.span) : null,
        y3: c3 ? calcCagr(latest.val, c3.pt.val, c3.span) : null,
        y5: c5 ? calcCagr(latest.val, c5.pt.val, c5.span) : null,
        y10: c10 ? calcCagr(latest.val, c10.pt.val, c10.span) : null,
        max: maxSpan >= 2 ? calcCagr(latest.val, oldest.val, maxSpan) : null,
      });
    }
    return out;
  }

  function calcWacc(data, overrides) {
    const ov = overrides || {};
    const isSaudi = data.market === "saudi";
    const snap = data.snapshot || {};
    const ann0 = (data.annual && data.annual[0]) || {};
    const ttm = data.ttm || ann0;

    const rf = num(ov.rf) !== null ? num(ov.rf) : (isSaudi ? 4.75 : 4.25);
    const erp = num(ov.erp) !== null ? num(ov.erp) : (isSaudi ? 5.5 : 4.75);
    const rawBeta = num(snap.beta5y) ?? num(snap.beta3y) ?? num(snap.beta1y) ?? 1.0;
    const beta = round(clamp(rawBeta, 0.55, 1.95), 2);
    const ke = round(clamp(rf + beta * erp, 7.5, 16.5), 2);

    const debt = Math.max(0, num(snap.debt) ?? num(ann0.debt) ?? 0);
    const mcap = Math.max(0, num(snap.marketCap) || 0);
    const intExp = Math.abs(num(ttm.interestExpense) ?? num(ann0.interestExpense) ?? 0);
    let kd = 5.8;
    if (debt > 0 && intExp > 0) {
      kd = round(clamp((intExp / debt) * 100, 3.2, 11.5), 2);
    }

    let taxRate = isSaudi ? 10.0 : 21.0;
    const ebt = num(ttm.pretaxIncome) ?? num(ann0.pretaxIncome);
    const tax = num(ttm.taxExpense) ?? num(ann0.taxExpense);
    if (ebt > 0 && tax >= 0) {
      taxRate = round(clamp((tax / ebt) * 100, 0, 35), 2);
    }

    const totalCap = mcap + debt;
    const equityWeight = totalCap > 0 ? mcap / totalCap : 1;
    const debtWeight = totalCap > 0 ? debt / totalCap : 0;
    const rawWacc = data.companyType === "bank"
      ? ke
      : (equityWeight * ke + debtWeight * kd * (1 - taxRate / 100));
    const wacc = round(clamp(rawWacc, 6.8, 15.5), 2);

    return {
      rf: rf,
      erp: erp,
      beta: beta,
      ke: ke,
      kd: kd,
      taxRate: taxRate,
      equityWeight: round(equityWeight * 100, 1),
      debtWeight: round(debtWeight * 100, 1),
      wacc: wacc,
    };
  }

  function runDcfCore(baseFcf, growthPct, discountPct, terminalPct, years, cash, debt, shares) {
    if (!(baseFcf > 0) || !(shares > 0)) return null;
    const g = growthPct / 100;
    const r = discountPct / 100;
    const gt = terminalPct / 100;
    if (r <= gt + 0.005) return null;

    let pvFcf = 0;
    let curFcf = baseFcf;
    const projections = [];
    for (let yr = 1; yr <= years; yr += 1) {
      curFcf = curFcf * (1 + g);
      const pv = curFcf / Math.pow(1 + r, yr);
      pvFcf += pv;
      projections.push({ year: yr, fcf: Math.round(curFcf), pv: Math.round(pv) });
    }
    const termFcf = curFcf * (1 + gt);
    const termVal = termFcf / (r - gt);
    const pvTerm = termVal / Math.pow(1 + r, years);
    const enterpriseVal = pvFcf + pvTerm;
    const equityVal = enterpriseVal + (cash || 0) - (debt || 0);
    const perShare = equityVal / shares;
    if (!(perShare > 0) || !Number.isFinite(perShare)) return null;

    return {
      fairValue: round(perShare, 2),
      enterpriseVal: Math.round(enterpriseVal),
      equityVal: Math.round(equityVal),
      pvFcf: Math.round(pvFcf),
      pvTerm: Math.round(pvTerm),
      termSharePct: round((pvTerm / enterpriseVal) * 100, 1),
      projections: projections,
    };
  }

  function solveReverseDcf(targetPrice, baseFcf, discountPct, terminalPct, years, cash, debt, shares) {
    if (!(targetPrice > 0) || !(baseFcf > 0) || !(shares > 0)) return null;
    let lo = -25;
    let hi = 55;
    const fLo = runDcfCore(baseFcf, lo, discountPct, terminalPct, years, cash, debt, shares);
    const fHi = runDcfCore(baseFcf, hi, discountPct, terminalPct, years, cash, debt, shares);
    if (!fLo || !fHi) return null;
    if (targetPrice <= fLo.fairValue) return { impliedGrowthPct: lo, bounded: "below" };
    if (targetPrice >= fHi.fairValue) return { impliedGrowthPct: hi, bounded: "above" };
    for (let it = 0; it < 42; it += 1) {
      const mid = (lo + hi) / 2;
      const res = runDcfCore(baseFcf, mid, discountPct, terminalPct, years, cash, debt, shares);
      if (!res) break;
      if (res.fairValue < targetPrice) lo = mid;
      else hi = mid;
    }
    return { impliedGrowthPct: round((lo + hi) / 2, 2), bounded: null };
  }

  function calcValuations(data, growthMatrix, waccObj, userInputs) {
    const inp = userInputs || {};
    const snap = data.snapshot || {};
    const ann = Array.isArray(data.annual) ? data.annual : [];
    const ttm = data.ttm || ann[0] || {};
    const price = num(snap.price);
    const shares = num(snap.sharesOutstanding) || num(ttm.sharesDiluted) || num(ttm.sharesBasic);
    const isBank = data.companyType === "bank";
    const isReit = data.companyType === "reit";
    const isInsurance = data.companyType === "insurance";

    const findGrowth = function (key) {
      const row = growthMatrix.find(function (x) { return x.key === key; });
      if (!row) return null;
      return (row.y5 && row.y5.pct !== null) ? row.y5.pct
        : (row.y3 && row.y3.pct !== null) ? row.y3.pct
        : (row.max && row.max.pct !== null) ? row.max.pct
        : (row.y1 && row.y1.pct !== null) ? row.y1.pct : null;
    };

    const revG = findGrowth("revenue");
    const epsG = findGrowth("epsDiluted");
    const fcfG = findGrowth("fcf");
    const dpsG = findGrowth("dps");

    // Normalized base FCF (use TTM if positive, else median of last 3 annual FCFs)
    const recentFcfs = [];
    if (num(ttm.fcf) > 0) recentFcfs.push(num(ttm.fcf));
    for (let i = 0; i < Math.min(3, ann.length); i += 1) {
      if (num(ann[i].fcf) > 0) recentFcfs.push(num(ann[i].fcf));
    }
    const baseFcf = num(ttm.fcf) > 0
      ? num(ttm.fcf)
      : (recentFcfs.length ? median(recentFcfs) : null);

    // Default DCF assumptions (user sliders override)
    const growthBlends = [revG, epsG, fcfG].filter(function (v) { return v !== null && v > -20 && v < 40; });
    const autoGrowth = growthBlends.length
      ? round(clamp(median(growthBlends), 2.5, 16.0), 1)
      : 6.5;
    const dcfGrowth = num(inp.dcfGrowth) !== null ? clamp(num(inp.dcfGrowth), -10, 35) : autoGrowth;
    const dcfWacc = num(inp.dcfWacc) !== null ? clamp(num(inp.dcfWacc), 5, 20) : waccObj.wacc;
    const dcfTerminal = num(inp.dcfTerminal) !== null ? clamp(num(inp.dcfTerminal), 0.5, 5.0) : (data.market === "saudi" ? 2.75 : 2.5);
    const dcfYears = 5;

    const cash = Math.max(0, num(snap.cash) ?? num(ttm.cash) ?? 0);
    const debt = Math.max(0, num(snap.debt) ?? num(ttm.debt) ?? 0);

    const models = [];
    let dcfDetail = null;
    let reverseDcf = null;
    let sensitivity = null;

    // 1) 2-Stage DCF (Corporate & non-bank/non-REIT cash generators)
    if (!isBank && !isReit && baseFcf > 0 && shares > 0) {
      dcfDetail = runDcfCore(baseFcf, dcfGrowth, dcfWacc, dcfTerminal, dcfYears, cash, debt, shares);
      if (dcfDetail && dcfDetail.fairValue > 0) {
        models.push({
          id: "dcf",
          nameAr: "التدفق النقدي المخصوم (DCF)",
          nameEn: "2-Stage DCF (FCFF)",
          fairValue: dcfDetail.fairValue,
          primary: !isInsurance,
          formula: "PV(FCF 5Y) + PV(Terminal) + Cash − Debt ÷ Shares",
          assumptionsAr: "نمو " + dcfGrowth + "% · خصم " + dcfWacc + "% · نهائي " + dcfTerminal + "%",
          assumptionsEn: "Growth " + dcfGrowth + "% · WACC " + dcfWacc + "% · Term " + dcfTerminal + "%",
        });

        // 5x5 Sensitivity Heatmap (WACC rows x Terminal Growth cols)
        const waccSteps = [-2, -1, 0, 1, 2].map(function (d) { return round(clamp(dcfWacc + d, 5.5, 20), 2); });
        const termSteps = [-1.0, -0.5, 0, 0.5, 1.0].map(function (d) { return round(clamp(dcfTerminal + d, 0.5, 5.0), 2); });
        const matrix = [];
        for (let r = 0; r < waccSteps.length; r += 1) {
          const rowVals = [];
          for (let c = 0; c < termSteps.length; c += 1) {
            const cell = runDcfCore(baseFcf, dcfGrowth, waccSteps[r], termSteps[c], dcfYears, cash, debt, shares);
            rowVals.push({
              wacc: waccSteps[r],
              term: termSteps[c],
              fairValue: cell ? cell.fairValue : null,
              upsidePct: cell && price > 0 ? round(((cell.fairValue - price) / price) * 100, 1) : null,
              isCenter: r === 2 && c === 2,
            });
          }
          matrix.push(rowVals);
        }
        sensitivity = { waccSteps: waccSteps, termSteps: termSteps, matrix: matrix };

        // 2) Reverse DCF (What growth rate is the market pricing in right now?)
        if (price > 0) {
          const revRes = solveReverseDcf(price, baseFcf, dcfWacc, dcfTerminal, dcfYears, cash, debt, shares);
          if (revRes) {
            reverseDcf = Object.assign({}, revRes, {
              historicalGrowthPct: autoGrowth,
              gapPct: round(revRes.impliedGrowthPct - autoGrowth, 2),
              waccUsed: dcfWacc,
              terminalUsed: dcfTerminal,
            });
          }
        }
      }
    }

    // 3) Benjamin Graham Number: sqrt(22.5 * EPS * BVPS)
    const epsTtm = num(snap.epsTtm) ?? num(ttm.epsDiluted) ?? num(ann[0] && ann[0].epsDiluted);
    const bvps = num(snap.bvps) ?? num(ttm.bvps) ?? (num(snap.equity) > 0 && shares > 0 ? snap.equity / shares : null);
    if (epsTtm > 0 && bvps > 0) {
      const gNum = round(Math.sqrt(22.5 * epsTtm * bvps), 2);
      if (gNum > 0) {
        models.push({
          id: "graham_number",
          nameAr: "رقم بنجامين غراهام",
          nameEn: "Benjamin Graham Number",
          fairValue: gNum,
          primary: isBank || isInsurance || !dcfDetail,
          formula: "√(22.5 × EPS × BVPS)",
          assumptionsAr: "EPS " + round(epsTtm, 2) + " · القيمة الدفترية " + round(bvps, 2),
          assumptionsEn: "EPS " + round(epsTtm, 2) + " · BVPS " + round(bvps, 2),
        });
      }
    }

    // 4) Revised Benjamin Graham Growth Formula: EPS * (8.5 + 2g) * (4.4 / Y)
    if (epsTtm > 0) {
      const gGraham = round(clamp(epsG !== null ? epsG : (revG !== null ? revG : 5), 0, 14), 1);
      const bondY = data.market === "saudi" ? 5.25 : 5.1;
      const gVal = round(epsTtm * (8.5 + 2 * gGraham) * (4.4 / bondY), 2);
      if (gVal > 0) {
        models.push({
          id: "graham_growth",
          nameAr: "معادلة غراهام للنمو",
          nameEn: "Graham Growth Formula",
          fairValue: gVal,
          primary: !isReit && !isBank,
          formula: "EPS × (8.5 + 2g) × (4.4 / Y)",
          assumptionsAr: "نمو متوقع " + gGraham + "% · عائد السندات " + bondY + "%",
          assumptionsEn: "Growth " + gGraham + "% · Bond Yield " + bondY + "%",
        });
      }
    }

    // 5) Peter Lynch Fair Value & PEGY: EPS * (Growth% + DivYield%)
    const divYield = Math.max(0, num(snap.dividendYield) || 0);
    let pegy = null;
    if (epsTtm > 0) {
      const lynchG = clamp(epsG !== null ? epsG : (revG !== null ? revG : 0), 0, 22);
      const totalRate = round(lynchG + divYield, 2);
      if (totalRate >= 4) {
        const lynchVal = round(epsTtm * totalRate, 2);
        if (snap.pe > 0) pegy = round(snap.pe / totalRate, 2);
        models.push({
          id: "lynch",
          nameAr: "قيمة بيتر لينش (PEGY)",
          nameEn: "Peter Lynch (PEGY = 1.0x)",
          fairValue: lynchVal,
          primary: !isReit && totalRate >= 6 && totalRate <= 25,
          formula: "EPS × (EPS Growth% + Dividend Yield%)",
          assumptionsAr: "نمو " + round(lynchG, 1) + "% + توزيع " + round(divYield, 2) + "%",
          assumptionsEn: "Growth " + round(lynchG, 1) + "% + Yield " + round(divYield, 2) + "%",
        });
      }
    }

    // 6) Dividend Discount Model (DDM — Gordon Growth)
    const latestDps = num(ann[0] && ann[0].dps) ?? (price > 0 && divYield > 0 ? (price * divYield) / 100 : null);
    const roePct = num(snap.roe);
    const payoutPct = num(snap.payoutRatio);
    if (latestDps > 0) {
      const sustG = roePct > 0 && payoutPct >= 0 && payoutPct < 95
        ? (roePct / 100) * (1 - payoutPct / 100) * 100
        : null;
      const rawDdmG = num(inp.ddmGrowth) !== null
        ? num(inp.ddmGrowth)
        : (dpsG !== null ? clamp(dpsG, 1.0, 6.5) : (sustG !== null ? clamp(sustG, 1.5, 6.0) : 3.0));
      const ke = waccObj.ke;
      const ddmG = round(clamp(rawDdmG, 0.5, Math.min(7.0, ke - 2.0)), 2);
      if (ke > ddmG + 1.2) {
        const ddmVal = round((latestDps * (1 + ddmG / 100)) / ((ke - ddmG) / 100), 2);
        if (ddmVal > 0 && (!price || ddmVal < price * 4)) {
          models.push({
            id: "ddm",
            nameAr: "نموذج خصم التوزيعات (DDM)",
            nameEn: "Dividend Discount (Gordon)",
            fairValue: ddmVal,
            primary: isBank || isReit || divYield >= 2.5,
            formula: "DPS × (1 + g) ÷ (Ke − g)",
            assumptionsAr: "توزيع " + round(latestDps, 2) + " · نمو " + ddmG + "% · عائد مطلوب " + ke + "%",
            assumptionsEn: "DPS " + round(latestDps, 2) + " · g " + ddmG + "% · Ke " + ke + "%",
          });
        }
      }
    }

    // 7) 2-Stage Residual Income / Excess Return Model (Gold standard for Saudi Banks & Insurance)
    if (!isReit && bvps > 0 && roePct !== null && roePct > 0) {
      const ke = waccObj.ke / 100;
      const histRoes = ann.slice(0, 5).map(function (r) { return num(r.roe) !== null ? r.roe * 100 : null; }).filter(function (v) { return v !== null && v > 0 && v < 60; });
      const normRoePct = round(histRoes.length >= 2 ? median(histRoes) : clamp(roePct, 3, 40), 2);
      const roeDec = normRoePct / 100;
      const retain = payoutPct !== null && payoutPct >= 0 && payoutPct <= 95 ? (1 - payoutPct / 100) : 0.45;
      const gStage1 = clamp(roeDec * retain, 0.02, 0.12);
      const gTerm = data.market === "saudi" ? 0.035 : 0.03;

      let curBv = bvps;
      let pvExcess = 0;
      for (let yr = 1; yr <= 5; yr += 1) {
        const excess = (roeDec - ke) * curBv;
        pvExcess += excess / Math.pow(1 + ke, yr);
        curBv = curBv * (1 + gStage1);
      }
      // Terminal ROE fades halfway toward Ke + 2% competitive moat
      const termRoe = Math.max(ke, (roeDec + ke + 0.015) / 2);
      const termExcess = ((termRoe - ke) * curBv) / Math.max(0.02, ke - gTerm);
      const riFairVal = round(Math.max(bvps * 0.5, bvps + pvExcess + termExcess / Math.pow(1 + ke, 5)), 2);
      const impliedPb = round(riFairVal / bvps, 2);
      if (riFairVal > 0) {
        models.push({
          id: "residual_income",
          nameAr: isBank ? "نموذج الدخل المتبقي للبنوك (2-Stage RI)" : "نموذج الدخل المتبقي (P/B العادل)",
          nameEn: isBank ? "2-Stage Bank Excess Return" : "Residual Income (Justified P/B)",
          fairValue: riFairVal,
          primary: isBank || isInsurance,
          formula: "BVPS + Σ PV((ROE − Ke) × BV) + Terminal RI",
          assumptionsAr: "ROE متوسط " + normRoePct + "% · P/B مبرر " + impliedPb + "x",
          assumptionsEn: "Norm ROE " + normRoePct + "% · Justified P/B " + impliedPb + "x",
        });
      }
    }

    // 7b) REIT Net Asset Value (P/NAV Benchmark)
    if (isReit && bvps > 0) {
      const reitNavFair = round(bvps * 0.9, 2);
      models.push({
        id: "reit_nav",
        nameAr: "صافي قيمة أصول الصندوق (0.9x NAV)",
        nameEn: "REIT Net Asset Value (0.9x NAV)",
        fairValue: reitNavFair,
        primary: true,
        formula: "Book Value / Unit (NAV) × 0.90",
        assumptionsAr: "القيمة الدفترية للوحدة " + round(bvps, 2) + " (خصم سيولة 10%)",
        assumptionsEn: "Book NAV/Unit " + round(bvps, 2) + " (10% liquidity discount)",
      });
    }

    // 8) Historical Multiples Valuation (Stock's Own Full Historical Median P/E or P/B)
    const histPes = ann.map(function (r) { return num(r.pe); }).filter(function (v) { return v !== null && v >= 4 && v <= 65; });
    const medPe = median(histPes);
    if (medPe && epsTtm > 0) {
      const histPeVal = round(medPe * epsTtm, 2);
      models.push({
        id: "hist_pe",
        nameAr: "مضاعف الربحية التاريخي للسهم",
        nameEn: "Historical Median P/E",
        fairValue: histPeVal,
        primary: true,
        formula: "Median Historical P/E (" + histPes.length + "Y) × EPS TTM",
        assumptionsAr: "متوسط مكرر تاريخي " + round(medPe, 1) + "x (" + histPes.length + " سنة)",
        assumptionsEn: "Median P/E " + round(medPe, 1) + "x (" + histPes.length + "Y)",
      });
    }

    // Compute upside/downside for every model
    for (let i = 0; i < models.length; i += 1) {
      const m = models[i];
      m.upsidePct = price > 0 ? round(((m.fairValue - price) / price) * 100, 1) : null;
    }

    // Composite Fair Value: median of primary models (falling back to all models if none primary)
    const primaryVals = models.filter(function (m) { return m.primary; }).map(function (m) { return m.fairValue; });
    const allVals = models.map(function (m) { return m.fairValue; });
    const pool = primaryVals.length >= 2 ? primaryVals : allVals;
    const compositeFair = pool.length ? round(median(pool), 2) : null;
    const sortedPool = pool.slice().sort(function (a, b) { return a - b; });
    const lowFair = sortedPool.length ? round(sortedPool[0], 2) : null;
    const highFair = sortedPool.length ? round(sortedPool[sortedPool.length - 1], 2) : null;
    const upsidePct = compositeFair && price > 0 ? round(((compositeFair - price) / price) * 100, 1) : null;
    const marginOfSafetyPct = compositeFair && price > 0 ? round(((compositeFair - price) / compositeFair) * 100, 1) : null;

    return {
      price: price,
      models: models,
      compositeFair: compositeFair,
      lowFair: lowFair,
      highFair: highFair,
      upsidePct: upsidePct,
      marginOfSafetyPct: marginOfSafetyPct,
      buyZones: compositeFair ? {
        mos15: round(compositeFair * 0.85, 2),
        mos25: round(compositeFair * 0.75, 2),
        mos35: round(compositeFair * 0.65, 2),
      } : null,
      pegy: pegy,
      historicalMedPe: medPe ? round(medPe, 2) : null,
      dcfInputs: {
        baseFcf: baseFcf,
        growthPct: dcfGrowth,
        autoGrowthPct: autoGrowth,
        waccPct: dcfWacc,
        terminalPct: dcfTerminal,
        years: dcfYears,
      },
      dcfDetail: dcfDetail,
      reverseDcf: reverseDcf,
      sensitivity: sensitivity,
    };
  }

  function calcPiotroski(data) {
    const ann = Array.isArray(data.annual) ? data.annual : [];
    const cur = ann[0] || null;
    const prev = ann[1] || null;
    if (!cur) return null;

    const checks = [];
    const add = function (id, cat, titleAr, titleEn, pass, detail) {
      checks.push({ id: id, cat: cat, titleAr: titleAr, titleEn: titleEn, pass: pass, detail: detail });
    };

    const ni0 = num(cur.netIncome);
    const ocf0 = num(cur.ocf);
    const ast0 = num(cur.assets);
    const ast1 = prev ? num(prev.assets) : null;
    const roa0 = ni0 !== null && ast0 > 0 ? (ni0 / ast0) * 100 : null;
    const roa1 = prev && num(prev.netIncome) !== null && ast1 > 0 ? (prev.netIncome / ast1) * 100 : null;

    // 1. Positive Net Income
    add("ni", "profitability", "صافي ربح إيجابي", "Positive Net Income", ni0 !== null ? ni0 > 0 : null, ni0 !== null ? (ni0 > 0 ? "Positive (+)" : "Negative (-)") : "—");
    // 2. Positive Operating Cash Flow
    add("ocf", "profitability", "تدفق نقدي تشغيلي موجب", "Positive Operating Cash Flow", ocf0 !== null ? ocf0 > 0 : null, ocf0 !== null ? (ocf0 > 0 ? "Positive (+)" : "Negative (-)") : "—");
    // 3. Improving ROA
    add("roa", "profitability", "تحسّن العائد على الأصول (ROA)", "Higher ROA YoY", (roa0 !== null && roa1 !== null) ? roa0 > roa1 : null, (roa0 !== null && roa1 !== null) ? (round(roa1, 2) + "% → " + round(roa0, 2) + "%") : "—");
    // 4. Quality of Earnings (CFO > Net Income)
    add("accrual", "profitability", "جودة الأرباح (التدفق التشغيلي > صافي الربح)", "Cash Flow > Net Income", (ocf0 !== null && ni0 !== null) ? ocf0 > ni0 : null, (ocf0 !== null && ni0 > 0) ? (round((ocf0 / ni0) * 100, 0) + "%") : "—");

    // 5. Lower Leverage (Debt/Assets YoY)
    const lev0 = num(cur.longTermDebt ?? cur.debt) !== null && ast0 > 0 ? (num(cur.longTermDebt ?? cur.debt) / ast0) * 100 : null;
    const lev1 = prev && num(prev.longTermDebt ?? prev.debt) !== null && ast1 > 0 ? (num(prev.longTermDebt ?? prev.debt) / ast1) * 100 : null;
    add("lev", "leverage", "انخفاض نسبة الدين إلى الأصول", "Lower Leverage YoY", (lev0 !== null && lev1 !== null) ? lev0 <= lev1 + 0.05 : null, (lev0 !== null && lev1 !== null) ? (round(lev1, 1) + "% → " + round(lev0, 1) + "%") : "—");

    // 6. Higher Current Ratio (or Equity/Assets for banks)
    if (data.companyType === "bank") {
      const eqA0 = num(cur.equity) > 0 && ast0 > 0 ? (cur.equity / ast0) * 100 : null;
      const eqA1 = prev && num(prev.equity) > 0 && ast1 > 0 ? (prev.equity / ast1) * 100 : null;
      add("liq", "leverage", "تحسّن كفاية حقوق الملكية / الأصول", "Higher Equity/Assets YoY", (eqA0 !== null && eqA1 !== null) ? eqA0 >= eqA1 - 0.05 : null, (eqA0 !== null && eqA1 !== null) ? (round(eqA1, 1) + "% → " + round(eqA0, 1) + "%") : "—");
    } else {
      const cr0 = num(cur.currentRatio);
      const cr1 = prev ? num(prev.currentRatio) : null;
      add("liq", "leverage", "تحسّن نسبة السيولة الجارية", "Higher Current Ratio YoY", (cr0 !== null && cr1 !== null) ? cr0 >= cr1 : null, (cr0 !== null && cr1 !== null) ? (round(cr1, 2) + " → " + round(cr0, 2)) : "—");
    }

    // 7. No Share Dilution
    const sh0 = num(cur.sharesDiluted ?? cur.sharesBasic);
    const sh1 = prev ? num(prev.sharesDiluted ?? prev.sharesBasic) : null;
    add("shares", "leverage", "عدم زيادة عدد الأسهم (لا تخفيف)", "No Share Dilution", (sh0 > 0 && sh1 > 0) ? sh0 <= sh1 * 1.015 : null, (sh0 > 0 && sh1 > 0) ? (round(((sh0 - sh1) / sh1) * 100, 1) + "%") : "—");

    // 8. Higher Gross Margin (or Net Margin for banks)
    const gm0 = data.companyType === "bank" ? num(cur.netMargin) : num(cur.grossMargin);
    const gm1 = prev ? (data.companyType === "bank" ? num(prev.netMargin) : num(prev.grossMargin)) : null;
    add("margin", "efficiency", data.companyType === "bank" ? "تحسّن هامش صافي الربح" : "تحسّن هامش مجمل الربح", data.companyType === "bank" ? "Higher Net Margin YoY" : "Higher Gross Margin YoY", (gm0 !== null && gm1 !== null) ? gm0 >= gm1 : null, (gm0 !== null && gm1 !== null) ? (round(gm1, 1) + "% → " + round(gm0, 1) + "%") : "—");

    // 9. Higher Asset Turnover
    const at0 = num(cur.revenue) > 0 && ast0 > 0 ? cur.revenue / ast0 : null;
    const at1 = prev && num(prev.revenue) > 0 && ast1 > 0 ? prev.revenue / ast1 : null;
    add("turnover", "efficiency", "تحسّن معدل دوران الأصول", "Higher Asset Turnover YoY", (at0 !== null && at1 !== null) ? at0 >= at1 : null, (at0 !== null && at1 !== null) ? (round(at1, 2) + "x → " + round(at0, 2) + "x") : "—");

    let score = 0;
    let evaluated = 0;
    for (let i = 0; i < checks.length; i += 1) {
      if (checks[i].pass !== null) {
        evaluated += 1;
        if (checks[i].pass) score += 1;
      }
    }
    if (evaluated < 4) return null;
    const scaled = Math.round((score / evaluated) * 9);
    const zone = scaled >= 7 ? "strong" : scaled >= 4 ? "moderate" : "weak";

    return {
      score: score,
      maxScore: evaluated,
      normalized9: scaled,
      zone: zone,
      checks: checks,
    };
  }

  function calcAltmanOrBankSolvency(data) {
    const snap = data.snapshot || {};
    const ann0 = (data.annual && data.annual[0]) || {};
    const ttm = data.ttm || ann0;

    // Banks & Insurance: Altman Z is academically invalid; use Bank/Financial Solvency Radar
    if (data.companyType === "bank" || data.companyType === "insurance") {
      const assets = num(ttm.assets) ?? num(ann0.assets) ?? num(snap.assets);
      const equity = num(ttm.equity) ?? num(ann0.equity) ?? num(snap.equity);
      const loans = num(ttm.netLoans) ?? num(ttm.grossLoans) ?? num(ann0.netLoans) ?? num(ann0.grossLoans);
      const deposits = num(ttm.totalDeposits) ?? num(ann0.totalDeposits);
      const nii = num(ttm.netInterestIncome) ?? num(ann0.netInterestIncome);
      const loanLosses = Math.abs(num(ttm.loanLosses) ?? num(ann0.loanLosses) ?? 0);

      const eqToAssets = equity > 0 && assets > 0 ? round((equity / assets) * 100, 2) : null;
      const ldr = loans > 0 && deposits > 0 ? round((loans / deposits) * 100, 1) : null;
      const provToNii = nii > 0 && loanLosses >= 0 ? round((loanLosses / nii) * 100, 1) : null;
      const roa = num(snap.roa);
      const roe = num(snap.roe);

      const items = [];
      let pts = 0;
      let total = 0;
      const push = function (labelAr, labelEn, valStr, ok, benchAr) {
        if (ok !== null) { total += 1; if (ok) pts += 1; }
        items.push({ labelAr: labelAr, labelEn: labelEn, value: valStr, ok: ok, benchAr: benchAr });
      };
      push("حقوق المساهمين / الأصول", "Equity / Assets", eqToAssets !== null ? eqToAssets + "%" : "—", eqToAssets !== null ? eqToAssets >= 10 : null, "≥ 10%");
      if (data.companyType === "bank") {
        push("نسبة القروض إلى الودائع (LDR)", "Loan-to-Deposit (LDR)", ldr !== null ? ldr + "%" : "—", ldr !== null ? (ldr >= 55 && ldr <= 108) : null, "55% – 108%");
        push("مخصصات الائتمان / صافي الدخل التمويلي", "Provisions / NII", provToNii !== null ? provToNii + "%" : "—", provToNii !== null ? provToNii <= 22 : null, "≤ 22%");
      }
      push("العائد على الأصول (ROA)", "Return on Assets", roa !== null ? roa + "%" : "—", roa !== null ? roa >= 1.2 : null, "≥ 1.2%");
      push("العائد على حقوق المساهمين (ROE)", "Return on Equity", roe !== null ? roe + "%" : "—", roe !== null ? roe >= 12 : null, "≥ 12%");

      const ratio = total > 0 ? pts / total : 0.5;
      return {
        mode: "bank_radar",
        score: pts,
        maxScore: total,
        zone: ratio >= 0.75 ? "safe" : ratio >= 0.45 ? "grey" : "distress",
        items: items,
      };
    }

    // REITs: CMA regulates REIT leverage (50% Debt/Assets cap) — Altman Z is structurally invalid for REITs
    if (data.companyType === "reit") {
      const assets = num(ttm.assets) ?? num(ann0.assets) ?? num(snap.assets);
      const debt = num(ttm.debt) ?? num(ann0.debt) ?? num(snap.debt);
      const equity = num(ttm.equity) ?? num(ann0.equity) ?? num(snap.equity);
      const ocf = num(ttm.ocf) ?? num(ann0.ocf);
      const divPaid = Math.abs(num(ttm.dividendsPaid) ?? num(ann0.dividendsPaid) ?? 0);

      const dToA = debt !== null && assets > 0 ? round((debt / assets) * 100, 1) : null;
      const eqToA = equity > 0 && assets > 0 ? round((equity / assets) * 100, 1) : null;
      const cov = ocf !== null && divPaid > 0 ? round(ocf / divPaid, 2) : null;
      const dy = num(snap.dividendYield);

      const items = [];
      let pts = 0;
      let total = 0;
      const push = function (labelAr, labelEn, valStr, ok, benchAr) {
        if (ok !== null) { total += 1; if (ok) pts += 1; }
        items.push({ labelAr: labelAr, labelEn: labelEn, value: valStr, ok: ok, benchAr: benchAr });
      };
      push("الديون / إجمالي الأصول (سقف CMA 50%)", "Debt / Total Assets (CMA 50% Cap)", dToA !== null ? dToA + "%" : "—", dToA !== null ? dToA <= 50 : null, "≤ 50%");
      push("حقوق مالكي الوحدات / الأصول", "Unitholders Equity / Assets", eqToA !== null ? eqToA + "%" : "—", eqToA !== null ? eqToA >= 45 : null, "≥ 45%");
      push("تغطية التدفق التشغيلي للتوزيعات", "OCF Dividend Coverage", cov !== null ? cov + "x" : "—", cov !== null ? cov >= 1.0 : null, "≥ 1.0x");
      push("عائد التوزيع النقدي", "Distribution Yield", dy !== null ? dy + "%" : "—", dy !== null ? dy >= 5.0 : null, "≥ 5.0%");

      const ratio = total > 0 ? pts / total : 0.5;
      return {
        mode: "reit_radar",
        score: pts,
        maxScore: total,
        zone: ratio >= 0.75 ? "safe" : ratio >= 0.45 ? "grey" : "distress",
        items: items,
      };
    }

    // Corporate Altman Z-Score & Emerging-Market Z''-Score
    const assets = num(ttm.assets) ?? num(ann0.assets) ?? num(snap.assets);
    const liab = num(ttm.liabilities) ?? num(ann0.liabilities) ?? num(snap.liabilities);
    const curA = num(ttm.currentAssets) ?? num(ann0.currentAssets);
    const curL = num(ttm.currentLiabilities) ?? num(ann0.currentLiabilities);
    const retEarn = num(ttm.retainedEarnings) ?? num(ann0.retainedEarnings);
    const ebit = num(ttm.operatingIncome) ?? num(ann0.operatingIncome) ?? num(ttm.pretaxIncome) ?? num(ann0.pretaxIncome);
    const rev = num(ttm.revenue) ?? num(ann0.revenue) ?? num(snap.revenueTtm);
    const mcap = num(snap.marketCap);
    const equity = num(ttm.equity) ?? num(ann0.equity) ?? num(snap.equity);

    if (!(assets > 0) || !(liab > 0)) return null;
    const wc = curA !== null && curL !== null ? (curA - curL) : 0;
    const x1 = wc / assets;
    const x2 = (retEarn !== null ? retEarn : 0) / assets;
    const x3 = (ebit !== null ? ebit : 0) / assets;
    const x4 = (mcap > 0 ? mcap : Math.max(0, equity || 0)) / liab;
    const x5 = (rev !== null ? rev : 0) / assets;

    const zOriginal = round(1.2 * x1 + 1.4 * x2 + 3.3 * x3 + 0.6 * x4 + 1.0 * x5, 2);
    const x4Book = Math.max(0, equity || 0) / liab;
    const zEmerging = round(6.56 * x1 + 3.26 * x2 + 6.72 * x3 + 1.05 * x4Book, 2);
    const zone = zOriginal >= 2.99 ? "safe" : zOriginal >= 1.81 ? "grey" : "distress";

    return {
      mode: "altman_z",
      zScore: zOriginal,
      zEmerging: zEmerging,
      zone: zone,
      components: {
        x1: round(x1, 3),
        x2: round(x2, 3),
        x3: round(x3, 3),
        x4: round(x4, 2),
        x5: round(x5, 2),
      },
    };
  }

  function calcBeneishMScore(data) {
    if (data.companyType === "bank" || data.companyType === "insurance") return null;
    const ann = Array.isArray(data.annual) ? data.annual : [];
    const c = ann[0];
    const p = ann[1];
    if (!c || !p) return null;
    if (!(c.revenue > 0) || !(p.revenue > 0) || !(c.assets > 0) || !(p.assets > 0)) return null;
    if (c.receivables == null || p.receivables == null || c.grossProfit == null || p.grossProfit == null) return null;

    const dsri = (c.receivables / c.revenue) / Math.max(1e-6, p.receivables / p.revenue);
    const gmC = c.grossProfit / c.revenue;
    const gmP = p.grossProfit / p.revenue;
    const gmi = gmC > 0 ? (gmP / gmC) : 1.0;

    const aqC = 1 - ((c.currentAssets || 0) + (c.netPpe || 0)) / c.assets;
    const aqP = 1 - ((p.currentAssets || 0) + (p.netPpe || 0)) / p.assets;
    const aqi = aqP > 0.01 ? clamp(aqC / aqP, 0.2, 4.0) : 1.0;

    const sgi = c.revenue / p.revenue;

    const depC = Math.abs(c.depAmort || 0);
    const depP = Math.abs(p.depAmort || 0);
    const depRateC = depC / Math.max(1, depC + (c.netPpe || 0));
    const depRateP = depP / Math.max(1, depP + (p.netPpe || 0));
    const depi = depRateC > 0.001 ? clamp(depRateP / depRateC, 0.4, 2.5) : 1.0;

    const sgaC = Math.abs(c.sga || 0) / c.revenue;
    const sgaP = Math.abs(p.sga || 0) / p.revenue;
    const sgai = sgaP > 0.001 ? clamp(sgaC / sgaP, 0.4, 2.5) : 1.0;

    const levC = ((c.currentLiabilities || 0) + (c.longTermDebt || 0)) / c.assets;
    const levP = ((p.currentLiabilities || 0) + (p.longTermDebt || 0)) / p.assets;
    const lvgi = levP > 0.001 ? clamp(levC / levP, 0.4, 2.5) : 1.0;

    const tata = c.ocf !== undefined && c.netIncome !== undefined
      ? (c.netIncome - c.ocf) / c.assets
      : 0;

    const m = -4.84
      + 0.92 * clamp(dsri, 0.3, 3.5)
      + 0.528 * clamp(gmi, 0.3, 3.0)
      + 0.404 * aqi
      + 0.892 * clamp(sgi, 0.3, 3.5)
      + 0.115 * depi
      - 0.172 * sgai
      + 4.679 * clamp(tata, -0.5, 0.5)
      - 0.327 * lvgi;

    if (!Number.isFinite(m)) return null;
    return {
      mScore: round(m, 2),
      clean: m < -1.78,
      threshold: -1.78,
      indices: {
        dsri: round(dsri, 2),
        gmi: round(gmi, 2),
        aqi: round(aqi, 2),
        sgi: round(sgi, 2),
        depi: round(depi, 2),
        sgai: round(sgai, 2),
        lvgi: round(lvgi, 2),
        tata: round(tata, 3),
      },
    };
  }

  function calcDuPont(data) {
    const ann = Array.isArray(data.annual) ? data.annual : [];
    const series = [];
    for (let i = 0; i < Math.min(5, ann.length); i += 1) {
      const r = ann[i];
      if (!(r.revenue > 0) || !(r.assets > 0) || !(r.equity > 0) || r.netIncome == null) continue;
      const netMargin = (r.netIncome / r.revenue) * 100;
      const assetTurnover = r.revenue / r.assets;
      const finLeverage = r.assets / r.equity;
      const roeCalc = (r.netIncome / r.equity) * 100;
      const ebit = num(r.operatingIncome);
      const ebt = num(r.pretaxIncome);
      const taxBurden = ebt > 0 ? r.netIncome / ebt : null;
      const interestBurden = ebit > 0 && ebt !== null ? ebt / ebit : null;
      const operMargin = ebit !== null ? (ebit / r.revenue) * 100 : null;
      series.push({
        period: r.period,
        roe: round(roeCalc, 2),
        netMargin: round(netMargin, 2),
        assetTurnover: round(assetTurnover, 3),
        finLeverage: round(finLeverage, 2),
        taxBurden: taxBurden !== null ? round(taxBurden, 3) : null,
        interestBurden: interestBurden !== null ? round(interestBurden, 3) : null,
        operMargin: operMargin !== null ? round(operMargin, 2) : null,
      });
    }
    return series;
  }

  function calcRoicVsWacc(data, waccObj) {
    const snap = data.snapshot || {};
    const ann0 = (data.annual && data.annual[0]) || {};
    const ttm = data.ttm || ann0;
    const isBank = data.companyType === "bank";

    if (isBank) {
      const roe = num(snap.roe);
      const ke = waccObj.ke;
      if (roe === null) return null;
      return {
        isBank: true,
        returnRate: round(roe, 2),
        costRate: ke,
        spread: round(roe - ke, 2),
        creatingValue: roe > ke,
        investedCapital: num(snap.equity),
        economicProfit: num(snap.equity) > 0 ? Math.round(snap.equity * ((roe - ke) / 100)) : null,
      };
    }

    let roic = num(snap.roic);
    const ebit = num(ttm.operatingIncome) ?? num(ann0.operatingIncome);
    const debt = Math.max(0, num(snap.debt) ?? num(ann0.debt) ?? 0);
    const equity = Math.max(0, num(snap.equity) ?? num(ann0.equity) ?? 0);
    const cash = Math.max(0, num(snap.cash) ?? num(ann0.cash) ?? 0);
    const investedCap = Math.max(0, debt + equity - cash * 0.8);
    const nopat = ebit !== null ? ebit * (1 - waccObj.taxRate / 100) : null;
    if (roic === null && nopat !== null && investedCap > 0) {
      roic = round((nopat / investedCap) * 100, 2);
    }
    if (roic === null) return null;
    const spread = round(roic - waccObj.wacc, 2);
    return {
      isBank: false,
      returnRate: round(roic, 2),
      costRate: waccObj.wacc,
      spread: spread,
      creatingValue: spread > 0,
      nopat: nopat !== null ? Math.round(nopat) : null,
      investedCapital: investedCap > 0 ? Math.round(investedCap) : null,
      economicProfit: investedCap > 0 ? Math.round(investedCap * (spread / 100)) : null,
    };
  }

  function calcCashQuality(data) {
    const ann = Array.isArray(data.annual) ? data.annual : [];
    const ttm = data.ttm || ann[0] || {};
    const ni = num(ttm.netIncome) ?? num(ann[0] && ann[0].netIncome);
    const ocf = num(ttm.ocf) ?? num(ann[0] && ann[0].ocf);
    const fcf = num(ttm.fcf) ?? num(ann[0] && ann[0].fcf);
    const assets = num(ttm.assets) ?? num(ann[0] && ann[0].assets);

    let fcfPosYears = 0;
    let fcfTotalYears = 0;
    let niPosYears = 0;
    let niTotalYears = 0;
    for (let i = 0; i < ann.length; i += 1) {
      if (num(ann[i].fcf) !== null) {
        fcfTotalYears += 1;
        if (ann[i].fcf > 0) fcfPosYears += 1;
      }
      if (num(ann[i].netIncome) !== null) {
        niTotalYears += 1;
        if (ann[i].netIncome > 0) niPosYears += 1;
      }
    }

    return {
      ocfToNi: ni > 0 && ocf !== null ? round((ocf / ni) * 100, 1) : null,
      fcfToNi: ni > 0 && fcf !== null ? round((fcf / ni) * 100, 1) : null,
      sloanAccruals: ni !== null && ocf !== null && assets > 0 ? round(((ni - ocf) / assets) * 100, 2) : null,
      fcfPosYears: fcfPosYears,
      fcfTotalYears: fcfTotalYears,
      niPosYears: niPosYears,
      niTotalYears: niTotalYears,
    };
  }

  function calcShariahRatios(data) {
    const snap = data.snapshot || {};
    const ann0 = (data.annual && data.annual[0]) || {};
    const ttm = data.ttm || ann0;
    const isFinancialSector = data.companyType === "bank" || data.companyType === "insurance";

    const mcap = num(snap.marketCap);
    const assets = num(ttm.assets) ?? num(ann0.assets) ?? num(snap.assets);
    const debt = num(ttm.debt) ?? num(ann0.debt) ?? num(snap.debt);
    const cash = num(ttm.cash) ?? num(ann0.cash) ?? num(snap.cash);
    const rec = num(ttm.receivables) ?? num(ann0.receivables);

    const debtToMcap = debt !== null && mcap > 0 ? round((debt / mcap) * 100, 2) : null;
    const debtToAssets = debt !== null && assets > 0 ? round((debt / assets) * 100, 2) : null;
    const cashToMcap = cash !== null && mcap > 0 ? round((cash / mcap) * 100, 2) : null;
    const recToAssets = rec !== null && assets > 0 ? round((rec / assets) * 100, 2) : null;

    const checks = [
      {
        id: "debt_mcap",
        labelAr: "الديون إلى القيمة السوقية (معيار AAOIFI)",
        labelEn: "Total Debt / Market Cap (AAOIFI)",
        valuePct: debtToMcap,
        limitPct: 30,
        pass: debtToMcap !== null ? debtToMcap < 30 : null,
      },
      {
        id: "debt_assets",
        labelAr: "الديون إلى إجمالي الأصول",
        labelEn: "Total Debt / Total Assets",
        valuePct: debtToAssets,
        limitPct: 30,
        pass: debtToAssets !== null ? debtToAssets < 30 : null,
      },
      {
        id: "cash_mcap",
        labelAr: "النقد والاستثمارات القصيرة / القيمة السوقية",
        labelEn: "Cash & ST Investments / Market Cap",
        valuePct: cashToMcap,
        limitPct: 30,
        pass: cashToMcap !== null ? cashToMcap < 30 : null,
      },
      {
        id: "rec_assets",
        labelAr: "الذمم المدينة / إجمالي الأصول",
        labelEn: "Receivables / Total Assets",
        valuePct: recToAssets,
        limitPct: 49,
        pass: recToAssets !== null ? recToAssets < 49 : null,
      },
    ];

    const corePass = !isFinancialSector
      && (debtToMcap === null || debtToMcap < 30)
      && (debtToAssets === null || debtToAssets < 33);

    return {
      isFinancialSector: isFinancialSector,
      quantitativePass: isFinancialSector ? null : corePass,
      checks: checks,
    };
  }

  function calcOverallScoreAndReasoning(data, growth, val, piotroski, solvency, beneish, roicEva, cashQ) {
    const snap = data.snapshot || {};
    const isBank = data.companyType === "bank";

    // Pillar 1: Valuation (/20)
    let pVal = 10;
    if (val.upsidePct !== null) {
      if (val.upsidePct >= 25) pVal = 19;
      else if (val.upsidePct >= 12) pVal = 16;
      else if (val.upsidePct >= 0) pVal = 13;
      else if (val.upsidePct >= -15) pVal = 9;
      else if (val.upsidePct >= -30) pVal = 6;
      else pVal = 3;
    } else if (snap.pe > 0) {
      pVal = snap.pe < 12 ? 17 : snap.pe < 18 ? 14 : snap.pe < 26 ? 10 : 6;
    }
    if (val.pegy !== null && val.pegy > 0 && val.pegy <= 1.0) pVal = Math.min(20, pVal + 1);

    // Pillar 2: Profitability (/20)
    let pProf = 8;
    const roe = num(snap.roe);
    const nm = num(snap.netMargin);
    if (roe !== null) {
      pProf = roe >= 20 ? 15 : roe >= 14 ? 13 : roe >= 9 ? 10 : roe > 0 ? 7 : 3;
    }
    if (roicEva && roicEva.spread !== null) {
      if (roicEva.spread >= 5) pProf += 5;
      else if (roicEva.spread > 0) pProf += 3;
      else pProf -= 2;
    } else if (nm !== null) {
      if (nm >= 20) pProf += 4;
      else if (nm >= 10) pProf += 2;
      else if (nm < 0) pProf -= 3;
    }
    pProf = clamp(Math.round(pProf), 0, 20);

    // Pillar 3: Growth (/20)
    const getG = function (k) {
      const r = growth.find(function (x) { return x.key === k; });
      if (!r) return null;
      return (r.y5 && r.y5.pct !== null) ? r.y5.pct
        : (r.max && r.max.pct !== null) ? r.max.pct
        : (r.y3 && r.y3.pct !== null) ? r.y3.pct : null;
    };
    const revG = getG("revenue");
    const epsG = getG("epsDiluted");
    let pGrow = 9;
    if (revG !== null) {
      pGrow = revG >= 15 ? 14 : revG >= 8 ? 12 : revG >= 3 ? 9 : revG >= 0 ? 7 : 4;
    }
    if (epsG !== null) {
      if (epsG >= 12) pGrow += 4;
      else if (epsG >= 5) pGrow += 2;
      else if (epsG < 0) pGrow -= 2;
    }
    if (cashQ.niTotalYears >= 5 && cashQ.niPosYears / cashQ.niTotalYears >= 0.9) pGrow += 2;
    pGrow = clamp(Math.round(pGrow), 0, 20);

    // Pillar 4: Financial Health & Forensic Quality (/20)
    let pHealth = 10;
    if (piotroski) {
      pHealth = Math.round((piotroski.normalized9 / 9) * 12);
    }
    if (solvency) {
      if (solvency.zone === "safe") pHealth += 6;
      else if (solvency.zone === "grey") pHealth += 3;
      else pHealth += 0;
    }
    if (beneish) {
      pHealth += beneish.clean ? 2 : -3;
    } else if (snap.currentRatio >= 1.5 || (isBank && snap.roa >= 1.2)) {
      pHealth += 2;
    }
    pHealth = clamp(Math.round(pHealth), 0, 20);

    // Pillar 5: Cash Flow & Dividends (/20)
    let pCash = 8;
    if (cashQ.fcfTotalYears > 0) {
      const fcfConsistency = cashQ.fcfPosYears / cashQ.fcfTotalYears;
      pCash = Math.round(fcfConsistency * 10);
    }
    if (cashQ.ocfToNi !== null && cashQ.ocfToNi >= 100) pCash += 4;
    else if (cashQ.ocfToNi !== null && cashQ.ocfToNi >= 75) pCash += 2;
    if (snap.dividendYield >= 3.5) pCash += 4;
    else if (snap.dividendYield > 0) pCash += 2;
    if (snap.continuousDivYears >= 10) pCash += 2;
    pCash = clamp(Math.round(pCash), 0, 20);

    const total = pVal + pProf + pGrow + pHealth + pCash;
    let grade = "C";
    let verdictKey = "fair";
    if (total >= 80) { grade = "A+"; verdictKey = "excellent"; }
    else if (total >= 70) { grade = "A"; verdictKey = "strong"; }
    else if (total >= 58) { grade = "B"; verdictKey = "good"; }
    else if (total >= 45) { grade = "C"; verdictKey = "fair"; }
    else { grade = "D"; verdictKey = "caution"; }

    // Automated Executive Reasoning (Strengths & Risks with concrete numbers)
    const strengths = [];
    const risks = [];

    if (val.upsidePct !== null && val.upsidePct >= 12) {
      strengths.push({
        ar: "يتداول السهم بخصم " + val.marginOfSafetyPct + "% عن متوسط القيمة العادلة المركّبة (" + val.compositeFair + ") بفرصة صعود +" + val.upsidePct + "%.",
        en: "Trades at a " + val.marginOfSafetyPct + "% discount to composite fair value (" + val.compositeFair + "), implying +" + val.upsidePct + "% upside.",
      });
    } else if (val.upsidePct !== null && val.upsidePct <= -15) {
      risks.push({
        ar: "السعر الحالي أعلى من القيمة العادلة المركّبة (" + val.compositeFair + ") بنحو " + Math.abs(val.upsidePct) + "% — هامش الأمان منخفض.",
        en: "Current price stands " + Math.abs(val.upsidePct) + "% above composite fair value (" + val.compositeFair + "), leaving no margin of safety.",
      });
    }

    if (roicEva && roicEva.spread !== null) {
      if (roicEva.spread >= 3) {
        strengths.push({
          ar: (isBank ? "العائد على حقوق الملكية (" + roicEva.returnRate + "%)" : "العائد على رأس المال المستثمر ROIC (" + roicEva.returnRate + "%)") + " يفوق تكلفة رأس المال (" + roicEva.costRate + "%) بفارق +" + roicEva.spread + "% — مؤشر خندق اقتصادي وخلق قيمة.",
          en: (isBank ? "ROE (" + roicEva.returnRate + "%)" : "ROIC (" + roicEva.returnRate + "%)") + " exceeds cost of capital (" + roicEva.costRate + "%) by +" + roicEva.spread + "% — strong value creation moat.",
        });
      } else if (roicEva.spread < -1) {
        risks.push({
          ar: (isBank ? "العائد على حقوق الملكية (" + roicEva.returnRate + "%)" : "العائد على رأس المال ROIC (" + roicEva.returnRate + "%)") + " أقل من تكلفة رأس المال (" + roicEva.costRate + "%) بفارق " + roicEva.spread + "%.",
          en: (isBank ? "ROE (" + roicEva.returnRate + "%)" : "ROIC (" + roicEva.returnRate + "%)") + " trails cost of capital (" + roicEva.costRate + "%) by " + roicEva.spread + "%.",
        });
      }
    }

    if (piotroski && piotroski.normalized9 >= 7) {
      strengths.push({
        ar: "قوة مالية عالية على مقياس بيوتروسكي (" + piotroski.score + "/" + piotroski.maxScore + ") تعكس تحسناً متزامناً في الربحية والكفاءة والسيولة.",
        en: "High Piotroski F-Score (" + piotroski.score + "/" + piotroski.maxScore + ") confirming broad improvements in profitability, leverage, and efficiency.",
      });
    } else if (piotroski && piotroski.normalized9 <= 3) {
      risks.push({
        ar: "تراجع مقياس بيوتروسكي (" + piotroski.score + "/" + piotroski.maxScore + ") يشير إلى ضغط في الهوامش أو السيولة أو التدفقات مقارنة بالعام الماضي.",
        en: "Weak Piotroski F-Score (" + piotroski.score + "/" + piotroski.maxScore + ") signals year-over-year pressure in margins, liquidity, or cash flows.",
      });
    }

    if (solvency && solvency.mode === "altman_z") {
      if (solvency.zone === "safe") {
        strengths.push({
          ar: "ملاءة مالية آمنة على مقياس ألتمان (Z = " + solvency.zScore + " > 2.99) مع مخاطر تعثر منخفضة جداً.",
          en: "Safe Altman Z-Score (" + solvency.zScore + " > 2.99) indicating robust balance sheet solvency.",
        });
      } else if (solvency.zone === "distress") {
        risks.push({
          ar: "مقياس ألتمان في منطقة الحذر المالي (Z = " + solvency.zScore + " < 1.81) — يُنصح بمراقبة المديونية وتغطية الفوائد.",
          en: "Altman Z-Score in distress zone (" + solvency.zScore + " < 1.81) — monitor leverage and debt coverage closely.",
        });
      }
    }

    if (beneish && !beneish.clean) {
      risks.push({
        ar: "تنبيه مقياس بينيش (M = " + beneish.mScore + " > -1.78): ارتفاع الاستحقاقات أو الذمم المدينة يستدعي مراجعة جودة الأرباح.",
        en: "Beneish M-Score alert (" + beneish.mScore + " > -1.78): elevated accruals or receivables warrant closer earnings quality review.",
      });
    }

    if (cashQ.niTotalYears >= 5 && cashQ.niPosYears === cashQ.niTotalYears) {
      strengths.push({
        ar: "سجل ربحي مستمر بدون أي سنة خسارة طوال " + cashQ.niTotalYears + " سنة متتالية من البيانات المتاحة.",
        en: "Unbroken profitability streak across all " + cashQ.niTotalYears + " years of recorded financial history.",
      });
    } else if (cashQ.niTotalYears >= 3 && cashQ.niPosYears < cashQ.niTotalYears * 0.6) {
      risks.push({
        ar: "تذبذب تاريخي في الربحية: حققت الشركة صافي ربح موجب في " + cashQ.niPosYears + " فقط من أصل " + cashQ.niTotalYears + " سنة.",
        en: "Cyclical/volatile earnings history: profitable in only " + cashQ.niPosYears + " of " + cashQ.niTotalYears + " recorded years.",
      });
    }

    if (snap.dividendYield >= 3.5) {
      strengths.push({
        ar: "عائد توزيعات نقدية جذاب (" + snap.dividendYield + "%)" + (snap.continuousDivYears >= 5 ? " مع انتظام توزيع لـ " + snap.continuousDivYears + " سنة متواصلة." : "."),
        en: "Attractive dividend yield (" + snap.dividendYield + "%)" + (snap.continuousDivYears >= 5 ? " backed by " + snap.continuousDivYears + " consecutive years of payouts." : "."),
      });
    }

    if (val.reverseDcf) {
      if (val.reverseDcf.gapPct > 5) {
        risks.push({
          ar: "نموذج DCF العكسي يكشف أن السعر يفترض نمواً سنوياً " + val.reverseDcf.impliedGrowthPct + "% للتدفق الحر (أعلى من التاريخي " + val.reverseDcf.historicalGrowthPct + "%).",
          en: "Reverse DCF implies " + val.reverseDcf.impliedGrowthPct + "% annual FCF growth baked into today's price (above historical " + val.reverseDcf.historicalGrowthPct + "%).",
        });
      } else if (val.reverseDcf.gapPct < -3) {
        strengths.push({
          ar: "نموذج DCF العكسي يوضح أن السوق يسعّر نمواً متحفظاً جداً (" + val.reverseDcf.impliedGrowthPct + "% فقط مقابل تاريخي " + val.reverseDcf.historicalGrowthPct + "%).",
          en: "Reverse DCF shows conservative market expectations (" + val.reverseDcf.impliedGrowthPct + "% implied FCF growth vs " + val.reverseDcf.historicalGrowthPct + "% historical).",
        });
      }
    }

    if (revG !== null && revG >= 10) {
      strengths.push({
        ar: "نمو إيرادات مركب قوي بمعدل " + revG + "% سنوياً خلال الفترة المتاحة.",
        en: "Strong compounding top-line revenue growth at " + revG + "% CAGR.",
      });
    } else if (revG !== null && revG < 0) {
      risks.push({
        ar: "انكماش في معدل نمو الإيرادات المركب (" + revG + "% سنوياً).",
        en: "Contracting multi-year revenue CAGR (" + revG + "% annually).",
      });
    }

    if (snap.payoutRatio > 85) {
      risks.push({
        ar: "نسبة توزيع الأرباح مرتفعة (" + snap.payoutRatio + "%) مما قد يحدّ من هامش نمو التوزيعات عند تباطؤ الأرباح.",
        en: "Elevated payout ratio (" + snap.payoutRatio + "%) leaves a thinner cushion if earnings soften.",
      });
    }
    if (snap.pb > 2.6 && isBank) {
      risks.push({
        ar: "يتداول المصرف بمضاعف قيمة دفترية مرتفع نسبياً (" + snap.pb + "x) يتطلب الحفاظ على عائد قوي على حقوق الملكية.",
        en: "Trades at an elevated Price-to-Book multiple (" + snap.pb + "x), requiring sustained high ROE.",
      });
    }
    if (solvency && solvency.mode === "reit_radar" && solvency.zone !== "safe") {
      risks.push({
        ar: "مستوى مديونية الصندوق أو تغطية التوزيعات يتطلب متابعة قريبة مقارنة بضوابط صناديق الريت (سقف 50% ديون/أصول).",
        en: "REIT leverage or distribution coverage warrants close monitoring against the 50% CMA debt-to-assets cap.",
      });
    }
    if (!risks.length && snap.beta5y > 1.15) {
      risks.push({
        ar: "معامل التذبذب (Beta = " + snap.beta5y + ") أعلى من متوسط السوق، ما يعني حساسية أكبر لتقلبات المؤشر العام.",
        en: "Higher market sensitivity (5Y Beta = " + snap.beta5y + ") compared to the broad index.",
      });
    }
    if (!risks.length && snap.debtToEquity > 0.8 && !isBank) {
      risks.push({
        ar: "الرافعة المالية (الديون/حقوق الملكية = " + snap.debtToEquity + "x) تستحق المتابعة مع تغيّر أسعار الفائدة.",
        en: "Financial leverage (Debt/Equity = " + snap.debtToEquity + "x) warrants monitoring under changing interest rates.",
      });
    }

    return {
      total: total,
      grade: grade,
      verdictKey: verdictKey,
      pillars: [
        { id: "valuation", score: pVal, max: 20, labelAr: "التقييم السعري", labelEn: "Valuation" },
        { id: "profitability", score: pProf, max: 20, labelAr: "الربحية والعوائد", labelEn: "Profitability" },
        { id: "growth", score: pGrow, max: 20, labelAr: "النمو التاريخي", labelEn: "Growth" },
        { id: "health", score: pHealth, max: 20, labelAr: "الملاءة والجودة", labelEn: "Health & Quality" },
        { id: "cash", score: pCash, max: 20, labelAr: "التدفقات والتوزيعات", labelEn: "Cash & Dividends" },
      ],
      strengths: strengths.slice(0, 5),
      risks: risks.slice(0, 5),
    };
  }

  function simulateDrip(params) {
    const initialAmount = Math.max(0, num(params.initialAmount) || 100000);
    const monthlyAdd = Math.max(0, num(params.monthlyAdd) || 0);
    const years = clamp(Math.round(num(params.years) || 10), 1, 30);
    const startYieldPct = clamp(num(params.yieldPct) || 0, 0, 20);
    const divGrowthPct = clamp(num(params.divGrowthPct) || 4, -5, 20);
    const priceGrowthPct = clamp(num(params.priceGrowthPct) || 6, -5, 25);
    const reinvest = params.reinvest !== false;

    let portfolioValue = initialAmount;
    let totalInvested = initialAmount;
    let totalDividends = 0;
    let curYield = startYieldPct / 100;
    const yearly = [];

    for (let y = 1; y <= years; y += 1) {
      const annualContrib = monthlyAdd * 12;
      totalInvested += annualContrib;
      portfolioValue += annualContrib;
      const annualDiv = portfolioValue * curYield;
      totalDividends += annualDiv;
      portfolioValue = portfolioValue * (1 + priceGrowthPct / 100) + (reinvest ? annualDiv : 0);
      curYield = clamp(curYield * ((1 + divGrowthPct / 100) / (1 + priceGrowthPct / 100)), 0, 0.25);
      yearly.push({
        year: y,
        invested: Math.round(totalInvested),
        value: Math.round(portfolioValue),
        annualDiv: Math.round(annualDiv),
        cumDiv: Math.round(totalDividends),
        yocPct: totalInvested > 0 ? round((annualDiv / totalInvested) * 100, 2) : 0,
      });
    }

    const last = yearly[yearly.length - 1] || { value: initialAmount, annualDiv: 0, cumDiv: 0, yocPct: 0, invested: initialAmount };
    return {
      finalValue: last.value,
      totalInvested: last.invested,
      totalGain: last.value - last.invested + (reinvest ? 0 : last.cumDiv),
      totalDividends: last.cumDiv,
      finalAnnualIncome: last.annualDiv,
      finalYieldOnCostPct: last.yocPct,
      yearly: yearly,
    };
  }

  function analyze(rawData, options) {
    const opts = options || {};
    const data = opts.livePrice ? applyLivePrice(rawData, opts.livePrice) : rawData;
    const growth = calcGrowthMatrix(data.annual);
    const wacc = calcWacc(data, opts.waccOverrides);
    const valuation = calcValuations(data, growth, wacc, opts.valuationInputs);
    const piotroski = calcPiotroski(data);
    const solvency = calcAltmanOrBankSolvency(data);
    const beneish = calcBeneishMScore(data);
    const dupont = calcDuPont(data);
    const roicEva = calcRoicVsWacc(data, wacc);
    const cashQuality = calcCashQuality(data);
    const shariah = calcShariahRatios(data);
    const scorecard = calcOverallScoreAndReasoning(data, growth, valuation, piotroski, solvency, beneish, roicEva, cashQuality);

    return {
      data: data,
      growth: growth,
      wacc: wacc,
      valuation: valuation,
      piotroski: piotroski,
      solvency: solvency,
      beneish: beneish,
      dupont: dupont,
      roicEva: roicEva,
      cashQuality: cashQuality,
      shariah: shariah,
      scorecard: scorecard,
    };
  }

  const api = {
    analyze: analyze,
    applyLivePrice: applyLivePrice,
    calcGrowthMatrix: calcGrowthMatrix,
    calcWacc: calcWacc,
    calcValuations: calcValuations,
    calcPiotroski: calcPiotroski,
    calcAltmanOrBankSolvency: calcAltmanOrBankSolvency,
    calcBeneishMScore: calcBeneishMScore,
    calcDuPont: calcDuPont,
    calcRoicVsWacc: calcRoicVsWacc,
    calcCashQuality: calcCashQuality,
    calcShariahRatios: calcShariahRatios,
    simulateDrip: simulateDrip,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ZGFinancialEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
