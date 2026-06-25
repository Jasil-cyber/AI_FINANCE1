document.addEventListener('DOMContentLoaded', () => {
    const tickerInput = document.getElementById('ticker');
    const analyzeBtn = document.getElementById('analyze-btn');
    const homeView = document.getElementById('home-view');
    const analysisView = document.getElementById('analysis-view');
    const backBtn = document.getElementById('back-btn');
    const analysisTickerEl = document.getElementById('analysis-ticker');
    const loader = document.getElementById('loader');
    const results = document.getElementById('results');
    const errorMessage = document.getElementById('error-message');
    const portfolioAmount = document.getElementById('portfolio-amount');
    const portfolioBtn = document.getElementById('portfolio-btn');
    const portfolioHint = document.getElementById('portfolio-hint');
    const tickerChips = document.querySelectorAll('.ticker-chip');
    let priceChart = null;
    let lastAnalysisData = null;

    analyzeBtn.addEventListener('click', () => performAnalysis());
    tickerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performAnalysis();
    });
    backBtn.addEventListener('click', showHome);
    portfolioBtn.addEventListener('click', runPortfolioSim);
    portfolioAmount.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !portfolioBtn.disabled) runPortfolioSim();
    });
    tickerChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const ticker = chip.dataset.ticker;
            tickerInput.value = ticker;
            setActiveChip(ticker);
            performAnalysis(ticker);
        });
    });

    function showAnalysis(ticker) {
        homeView.classList.add('hidden');
        analysisView.classList.remove('hidden');
        analysisTickerEl.textContent = ticker || tickerInput.value.trim().toUpperCase() || '—';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function showHome() {
        analysisView.classList.add('hidden');
        homeView.classList.remove('hidden');
        loader.classList.add('hidden');
        results.classList.add('hidden');
        errorMessage.classList.add('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (lastAnalysisData) {
            enablePortfolio(lastAnalysisData.ticker);
        }
    }

    function setActiveChip(ticker) {
        tickerChips.forEach(chip => {
            chip.classList.toggle('active', chip.dataset.ticker === ticker);
        });
    }

    function enablePortfolio(ticker) {
        portfolioAmount.disabled = false;
        portfolioBtn.disabled = false;
        portfolioHint.textContent = ticker
            ? `Based on your ${ticker} analysis — enter your budget below.`
            : 'Enter your budget to see a risk-based allocation.';
    }

    function scalePortfolio(amount, data) {
        const pct = data.portfolio.recommended_allocation_pct / 100;
        const invest = Math.round(amount * pct * 100) / 100;
        const cash = Math.round((amount - invest) * 100) / 100;
        const price = data.market.price;
        const shares = price > 0 ? Math.round((invest / price) * 10000) / 10000 : 0;
        return { budget: amount, invest_amount: invest, cash_reserve: cash, shares };
    }

    const AVG_STOCK_ANNUAL_GROWTH = 0.10;

    function calcAvgDailyGrowth(priceHistory) {
        if (!priceHistory || priceHistory.length < 2) {
            return Math.pow(1 + AVG_STOCK_ANNUAL_GROWTH, 1 / 365) - 1;
        }
        const start = priceHistory[0].price;
        const end = priceHistory[priceHistory.length - 1].price;
        const days = priceHistory.length - 1;
        if (start <= 0 || days <= 0) {
            return Math.pow(1 + AVG_STOCK_ANNUAL_GROWTH, 1 / 365) - 1;
        }
        return Math.pow(end / start, 1 / days) - 1;
    }

    function formatMoney(value) {
        return '$' + value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatPnl(pnl, invested) {
        const pct = invested > 0 ? ((pnl / invested) * 100).toFixed(1) : '0.0';
        const sign = pnl >= 0 ? '+' : '';
        return sign + formatMoney(pnl) + ' (' + sign + pct + '%)';
    }

    function riskLevelFrom30DayLoss(investAmount, dailyGrowth) {
        const futureValue = investAmount * Math.pow(1 + dailyGrowth, 30);
        const pnl = futureValue - investAmount;
        const lossPct = (pnl < 0 && investAmount > 0) ? Math.abs(pnl / investAmount) * 100 : 0;
        if (lossPct > 20) return { label: 'HIGH', class: 'high' };
        if (lossPct >= 5) return { label: 'MEDIUM', class: 'moderate' };
        return { label: 'LOW', class: 'low' };
    }

    function updateProjectedReturns(data, investAmount) {
        const dailyGrowth = calcAvgDailyGrowth(data.market.price_history);
        const annualPct = (Math.pow(1 + dailyGrowth, 365) - 1) * 100;
        const usedHistory = data.market.price_history && data.market.price_history.length >= 2;
        document.getElementById('pf-growth-note').textContent = usedHistory
            ? `Based on ~${annualPct.toFixed(1)}% annualized trend from 7-day history`
            : `Based on ~${(AVG_STOCK_ANNUAL_GROWTH * 100).toFixed(0)}% average annual stock growth`;

        [7, 30, 90].forEach(days => {
            const futureValue = Math.round(investAmount * Math.pow(1 + dailyGrowth, days) * 100) / 100;
            const pnl = Math.round((futureValue - investAmount) * 100) / 100;
            const valEl = document.getElementById('pf-proj-' + days + '-val');
            const pnlEl = document.getElementById('pf-proj-' + days + '-pnl');
            valEl.textContent = formatMoney(futureValue);
            pnlEl.textContent = formatPnl(pnl, investAmount);
            pnlEl.className = 'projected-pnl ' + (pnl >= 0 ? 'up' : 'down');
        });
    }

    function updatePortfolioUI(data, amounts) {
        const pf = data.portfolio;
        const ticker = data.ticker;
        document.getElementById('pf-ticker').textContent = ticker;
        document.getElementById('pf-invest').textContent = '$' + amounts.invest_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        document.getElementById('pf-cash').textContent = '$' + amounts.cash_reserve.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        document.getElementById('pf-shares').textContent = '~' + amounts.shares.toLocaleString() + ' shares @ $' + data.market.price.toLocaleString();
        document.getElementById('pf-pct').textContent = pf.recommended_allocation_pct + '% allocated · $' + amounts.budget.toLocaleString() + ' budget';
        const dailyGrowth = calcAvgDailyGrowth(data.market.price_history);
        updateProjectedReturns(data, amounts.invest_amount);
        const risk = riskLevelFrom30DayLoss(amounts.invest_amount, dailyGrowth);
        const riskEl = document.getElementById('pf-risk');
        riskEl.textContent = risk.label + ' RISK';
        riskEl.className = 'risk-badge ' + risk.class;
        document.getElementById('pf-reason').textContent = pf.reasoning;
        document.getElementById('portfolio-result').classList.remove('hidden');
    }

    function runPortfolioSim() {
        if (!lastAnalysisData) return;
        const amount = parseFloat(portfolioAmount.value);
        if (!amount || amount <= 0) return;
        const amounts = scalePortfolio(amount, lastAnalysisData);
        updatePortfolioUI(lastAnalysisData, amounts);
    }
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    function setStep(id, status) {
        const step = document.getElementById(id);
        const statusEl = step.querySelector('.pip-status');
        step.classList.remove('waiting', 'active', 'done');
        if (status === 'active') {
            step.classList.add('active');
            statusEl.textContent = 'Thinking...';
        } else if (status === 'done') {
            step.classList.add('done');
            statusEl.textContent = 'Done ✓';
        } else {
            step.classList.add('waiting');
            statusEl.textContent = 'Waiting...';
        }
    }
    function resetPipeline() {
        ['step-aria', 'step-rex', 'step-nova'].forEach(id => setStep(id, 'waiting'));
    }
    function revealCard(id) {
        const card = document.getElementById(id);
        card.classList.remove('card-visible');
        void card.offsetWidth; // force reflow
        card.classList.add('card-visible');
    }
    async function performAnalysis(tickerOverride) {
        const ticker = (tickerOverride || tickerInput.value.trim()).toUpperCase();
        if (!ticker) return;
        tickerInput.value = ticker;
        setActiveChip(ticker);
        showAnalysis(ticker);
        errorMessage.classList.add('hidden');
        results.classList.add('hidden');
        analyzeBtn.disabled = true;
        analysisTickerEl.textContent = ticker;
        document.querySelectorAll('.agent-card').forEach(c => c.classList.remove('card-visible'));
        resetPipeline();
        loader.classList.remove('hidden');
        try {
            // Step 1: ARIA starts thinking
            setStep('step-aria', 'active');
            const amountVal = parseFloat(portfolioAmount.value);
            const amountQuery = amountVal > 0 ? `&amount=${amountVal}` : '';
            const fetchPromise = fetch(`http://127.0.0.1:8000/analyze?ticker=${ticker}${amountQuery}`);
            // Simulate ARIA thinking time
            await sleep(1200);
            setStep('step-aria', 'done');
            // Step 2: REX starts thinking
            setStep('step-rex', 'active');
            await sleep(1000);
            setStep('step-rex', 'done');
            // Step 3: NOVA starts thinking
            setStep('step-nova', 'active');
            // Now wait for the real API response
            const response = await fetchPromise;
            if (!response.ok) {
                throw new Error('Failed to fetch data from the server');
            }
            const data = await response.json();
            lastAnalysisData = data;
            await sleep(600);
            setStep('step-nova', 'done');
            await sleep(400);
            // Hide loader, show results
            loader.classList.add('hidden');
            results.classList.remove('hidden');
            enablePortfolio(data.ticker);
            // Reveal cards one by one with stagger: NOVA → ARIA/REX → chart
            updateNOVA(data);
            revealCard('card-nova');
            await sleep(500);
            updateARIA(data);
            revealCard('card-aria');
            await sleep(300);
            updateREX(data);
            revealCard('card-rex');
            await sleep(400);
            revealCard('card-chart');
            await sleep(50);
            updateChart(data);
        } catch (error) {
            loader.classList.add('hidden');
            errorMessage.textContent = 'Error: Make sure the FastAPI server is running on http://127.0.0.1:8000';
            errorMessage.classList.remove('hidden');
            console.error(error);
        } finally {
            analyzeBtn.disabled = false;
        }
    }
    function updateARIA(data) {
        document.getElementById('price-val').textContent = '$' + data.market.price.toLocaleString();
        document.getElementById('rsi-val').textContent = data.market.rsi;
        document.getElementById('macd-val').textContent = data.market.macd;
        const techSignalVal = document.getElementById('tech-signal-val');
        techSignalVal.textContent = data.market.signal;
        techSignalVal.className = 'value ' + data.market.signal.toLowerCase();
    }
    function updateChart(data) {
        const history = data.market.price_history || [];
        const canvas = document.getElementById('price-chart');
        const emptyEl = document.getElementById('chart-empty');
        const chartWrap = canvas.parentElement;
        const priceEl = document.getElementById('chart-price');
        const changeEl = document.getElementById('chart-change');

        if (priceChart) {
            priceChart.destroy();
            priceChart = null;
        }

        if (!history.length) {
            chartWrap.classList.add('hidden');
            emptyEl.classList.remove('hidden');
            priceEl.textContent = '--';
            changeEl.textContent = '--';
            changeEl.className = 'chart-change';
            return;
        }

        chartWrap.classList.remove('hidden');
        emptyEl.classList.add('hidden');

        const startPrice = history[0].price;
        const endPrice = history[history.length - 1].price;
        const change = endPrice - startPrice;
        const changePct = ((change / startPrice) * 100).toFixed(2);
        const isUp = change >= 0;
        const lineColor = isUp ? '#10b981' : '#ef4444';

        priceEl.textContent = '$' + endPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        changeEl.textContent = (isUp ? '+' : '') + changePct + '%';
        changeEl.className = 'chart-change ' + (isUp ? 'up' : 'down');

        const labels = history.map(point => {
            const d = new Date(point.date + 'T12:00:00');
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        const prices = history.map(point => point.price);

        const ctx = canvas.getContext('2d');
        const chartHeight = canvas.parentElement.clientHeight || 260;
        const gradient = ctx.createLinearGradient(0, 0, 0, chartHeight);
        gradient.addColorStop(0, isUp ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        priceChart = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Price',
                        data: prices,
                        borderColor: lineColor,
                        backgroundColor: gradient,
                        fill: true,
                        tension: 0.35,
                        pointRadius: 0,
                        pointHoverRadius: 4,
                        pointHoverBackgroundColor: lineColor,
                        borderWidth: 2,
                    },
                    {
                        label: 'Start',
                        data: prices.map(() => startPrice),
                        borderColor: 'rgba(255, 255, 255, 0.25)',
                        borderDash: [4, 4],
                        borderWidth: 1,
                        pointRadius: 0,
                        fill: false,
                        tension: 0,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#1a1a1a',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        titleColor: '#888',
                        bodyColor: '#fff',
                        padding: 10,
                        displayColors: false,
                        filter: item => item.datasetIndex === 0,
                        callbacks: {
                            label: ctx => '$' + ctx.parsed.y.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                        border: { display: false },
                        ticks: {
                            color: '#666',
                            maxTicksLimit: 7,
                            padding: 6,
                        },
                    },
                    y: {
                        position: 'right',
                        beginAtZero: false,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.06)',
                            drawBorder: false,
                        },
                        border: { display: false },
                        ticks: {
                            color: '#666',
                            maxTicksLimit: 4,
                            padding: 8,
                            callback: value => value.toLocaleString(),
                        },
                    },
                },
            },
        });

        requestAnimationFrame(() => {
            if (priceChart) priceChart.resize();
        });
    }
    function updateREX(data) {
        const sentimentVal = document.getElementById('sentiment-val');
        sentimentVal.textContent = data.sentiment.sentiment;
        sentimentVal.className = 'value ' + data.sentiment.sentiment.toLowerCase();
        document.getElementById('articles-val').textContent = data.sentiment.recent_articles_analyzed;
    }
    function updateNOVA(data) {
        const decisionVal = document.getElementById('decision-val');
        decisionVal.textContent = data.decision.decision;
        decisionVal.className = 'decision-value ' + data.decision.decision.toLowerCase();
        document.getElementById('confidence-val').textContent = data.decision.confidence;
    }
});
