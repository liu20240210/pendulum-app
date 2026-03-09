/**
 * charts.js — Chart.js 可视化封装
 * 管理四个图表：角度-时间、角速度-时间、能量-时间、相空间
 */
class PendulumCharts {
    constructor() {
        this.maxPoints = 500;
        this.chartOptions = {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 0 },
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: 'rgba(255,255,255,0.6)',
                        font: { family: 'Inter', size: 11 },
                        boxWidth: 12,
                        padding: 10
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.9)',
                    titleColor: '#f0f2f5',
                    bodyColor: '#9ca3af',
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    cornerRadius: 8,
                    titleFont: { family: 'Inter' },
                    bodyFont: { family: 'Inter' }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.04)' },
                    ticks: { color: 'rgba(255,255,255,0.4)', font: { family: 'Inter', size: 10 }, maxTicksLimit: 8 },
                    title: { display: true, color: 'rgba(255,255,255,0.4)', font: { family: 'Inter', size: 11 } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.04)' },
                    ticks: { color: 'rgba(255,255,255,0.4)', font: { family: 'Inter', size: 10 } },
                    title: { display: true, color: 'rgba(255,255,255,0.4)', font: { family: 'Inter', size: 11 } }
                }
            }
        };
        this.initCharts();
    }

    initCharts() {
        // Angle vs Time
        this.angleChart = new Chart(document.getElementById('chart-angle'), {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'θ (°)',
                    data: [],
                    borderColor: '#6C63FF',
                    backgroundColor: 'rgba(108, 99, 255, 0.1)',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: true,
                    tension: 0.3
                }]
            },
            options: {
                ...this.chartOptions,
                scales: {
                    ...this.chartOptions.scales,
                    x: { ...this.chartOptions.scales.x, title: { ...this.chartOptions.scales.x.title, text: '时间 (s)' } },
                    y: { ...this.chartOptions.scales.y, title: { ...this.chartOptions.scales.y.title, text: '角度 (°)' } }
                }
            }
        });

        // Angular Velocity vs Time
        this.velocityChart = new Chart(document.getElementById('chart-velocity'), {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'ω (rad/s)',
                    data: [],
                    borderColor: '#FF6584',
                    backgroundColor: 'rgba(255, 101, 132, 0.1)',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: true,
                    tension: 0.3
                }]
            },
            options: {
                ...this.chartOptions,
                scales: {
                    ...this.chartOptions.scales,
                    x: { ...this.chartOptions.scales.x, title: { ...this.chartOptions.scales.x.title, text: '时间 (s)' } },
                    y: { ...this.chartOptions.scales.y, title: { ...this.chartOptions.scales.y.title, text: '角速度 (rad/s)' } }
                }
            }
        });

        // Energy vs Time
        this.energyChart = new Chart(document.getElementById('chart-energy'), {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '动能 Ek',
                        data: [],
                        borderColor: '#43E97B',
                        backgroundColor: 'rgba(67, 233, 123, 0.05)',
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: true,
                        tension: 0.3
                    },
                    {
                        label: '势能 Ep',
                        data: [],
                        borderColor: '#FBBF24',
                        backgroundColor: 'rgba(251, 191, 36, 0.05)',
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: true,
                        tension: 0.3
                    },
                    {
                        label: '总能量 E',
                        data: [],
                        borderColor: '#38BDF8',
                        backgroundColor: 'rgba(56, 189, 248, 0.05)',
                        borderWidth: 1.5,
                        pointRadius: 0,
                        borderDash: [5, 3],
                        fill: false,
                        tension: 0.3
                    }
                ]
            },
            options: {
                ...this.chartOptions,
                scales: {
                    ...this.chartOptions.scales,
                    x: { ...this.chartOptions.scales.x, title: { ...this.chartOptions.scales.x.title, text: '时间 (s)' } },
                    y: { ...this.chartOptions.scales.y, title: { ...this.chartOptions.scales.y.title, text: '能量 (J)' } }
                }
            }
        });

        // Phase Space (θ vs ω)
        this.phaseChart = new Chart(document.getElementById('chart-phase'), {
            type: 'scatter',
            data: {
                datasets: [{
                    label: '相空间',
                    data: [],
                    borderColor: 'rgba(108, 99, 255, 0.7)',
                    backgroundColor: 'rgba(108, 99, 255, 0.15)',
                    pointRadius: 1.5,
                    pointBackgroundColor: '#6C63FF',
                    showLine: true,
                    borderWidth: 1.5,
                    fill: false,
                    tension: 0
                }]
            },
            options: {
                ...this.chartOptions,
                scales: {
                    ...this.chartOptions.scales,
                    x: { ...this.chartOptions.scales.x, title: { ...this.chartOptions.scales.x.title, text: 'θ (°)' } },
                    y: { ...this.chartOptions.scales.y, title: { ...this.chartOptions.scales.y.title, text: 'ω (rad/s)' } }
                }
            }
        });
    }

    addDataPoint(time, angleDeg, omega, ek, ep) {
        const t = time.toFixed(2);

        // Angle chart
        this._pushData(this.angleChart, t, angleDeg);

        // Velocity chart
        this._pushData(this.velocityChart, t, omega);

        // Energy chart
        this.energyChart.data.labels.push(t);
        this.energyChart.data.datasets[0].data.push(ek);
        this.energyChart.data.datasets[1].data.push(ep);
        this.energyChart.data.datasets[2].data.push(ek + ep);
        if (this.energyChart.data.labels.length > this.maxPoints) {
            this.energyChart.data.labels.shift();
            this.energyChart.data.datasets.forEach(ds => ds.data.shift());
        }

        // Phase chart
        this.phaseChart.data.datasets[0].data.push({ x: angleDeg, y: omega });
        if (this.phaseChart.data.datasets[0].data.length > this.maxPoints) {
            this.phaseChart.data.datasets[0].data.shift();
        }
    }

    update() {
        this.angleChart.update();
        this.velocityChart.update();
        this.energyChart.update();
        this.phaseChart.update();
    }

    clear() {
        [this.angleChart, this.velocityChart].forEach(chart => {
            chart.data.labels = [];
            chart.data.datasets[0].data = [];
        });
        this.energyChart.data.labels = [];
        this.energyChart.data.datasets.forEach(ds => { ds.data = []; });
        this.phaseChart.data.datasets[0].data = [];
        this.update();
    }

    _pushData(chart, label, value) {
        chart.data.labels.push(label);
        chart.data.datasets[0].data.push(value);
        if (chart.data.labels.length > this.maxPoints) {
            chart.data.labels.shift();
            chart.data.datasets[0].data.shift();
        }
    }
}
