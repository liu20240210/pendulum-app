/**
 * analysis.js — 数据分析与参数提取
 * 峰值检测、周期计算、能量计算等
 */
class PendulumAnalysis {
    constructor() {
        this.angleHistory = [];   // {time, angle}
        this.peaks = [];
        this.mass = 0.5;          // 默认摆球质量 0.5 kg
    }

    reset() {
        this.angleHistory = [];
        this.peaks = [];
    }

    /**
     * 添加角度数据点
     * @param {number} time - 时间 (s)
     * @param {number} angleDeg - 角度 (°)
     */
    addSample(time, angleDeg) {
        this.angleHistory.push({ time, angle: angleDeg });
        // 保留最近 2000 个点
        if (this.angleHistory.length > 2000) {
            this.angleHistory.shift();
        }
        this._detectPeaks();
    }

    /**
     * 峰值检测 — 局部极大值
     */
    _detectPeaks() {
        const h = this.angleHistory;
        if (h.length < 5) return;

        const i = h.length - 3;
        const prev = h[i - 1];
        const curr = h[i];
        const next = h[i + 1];

        if (curr && prev && next) {
            if (curr.angle > prev.angle && curr.angle > next.angle && curr.angle > 2) {
                // 避免重复检测：新峰值与上一个峰值的时间间隔 > 0.2s
                if (this.peaks.length === 0 || (curr.time - this.peaks[this.peaks.length - 1].time) > 0.2) {
                    this.peaks.push({ time: curr.time, angle: curr.angle });
                    if (this.peaks.length > 100) this.peaks.shift();
                }
            }
        }
    }

    /**
     * 计算平均周期
     * @returns {number|null} 平均周期 (s)
     */
    getPeriod() {
        if (this.peaks.length < 2) return null;
        let totalDt = 0;
        let count = 0;
        for (let i = 1; i < this.peaks.length; i++) {
            totalDt += this.peaks[i].time - this.peaks[i - 1].time;
            count++;
        }
        return totalDt / count;
    }

    /**
     * 计算频率
     * @returns {number|null}
     */
    getFrequency() {
        const T = this.getPeriod();
        return T ? (1 / T) : null;
    }

    /**
     * 获取当前振幅 (最近一个峰值)
     * @returns {number|null}
     */
    getAmplitude() {
        if (this.peaks.length === 0) return null;
        return this.peaks[this.peaks.length - 1].angle;
    }

    /**
     * 计算理论周期 T = 2π√(L/g)
     * @param {number} L - 摆长 (m)
     * @param {number} g - 重力加速度 (m/s²)
     * @returns {number}
     */
    getTheoreticalPeriod(L, g) {
        return 2 * Math.PI * Math.sqrt(L / g);
    }

    /**
     * 计算能量
     * @param {number} angleRad - 当前角度 (rad)
     * @param {number} omegaRad - 当前角速度 (rad/s)
     * @param {number} L - 摆长 (m)
     * @param {number} g - 重力加速度 (m/s²)
     * @returns {{ek: number, ep: number, total: number}}
     */
    getEnergy(angleRad, omegaRad, L, g) {
        const m = this.mass;
        const v = L * omegaRad;
        const ek = 0.5 * m * v * v;
        const h = L * (1 - Math.cos(angleRad));
        const ep = m * g * h;
        return { ek, ep, total: ek + ep };
    }

    /**
     * 计算周期误差百分比
     * @param {number} L
     * @param {number} g
     * @returns {number|null}
     */
    getPeriodError(L, g) {
        const measured = this.getPeriod();
        if (!measured) return null;
        const theoretical = this.getTheoreticalPeriod(L, g);
        return Math.abs(measured - theoretical) / theoretical * 100;
    }

    /**
     * 估算阻尼系数 (通过振幅衰减)
     * @returns {number|null}
     */
    getDampingCoefficient() {
        if (this.peaks.length < 4) return null;
        const recent = this.peaks.slice(-6);
        if (recent.length < 3) return null;

        let totalDecay = 0;
        let count = 0;
        for (let i = 1; i < recent.length; i++) {
            if (recent[i - 1].angle > 0.5) {
                const ratio = recent[i].angle / recent[i - 1].angle;
                if (ratio > 0 && ratio < 1) {
                    totalDecay += -Math.log(ratio);
                    count++;
                }
            }
        }
        return count > 0 ? (totalDecay / count) : null;
    }

    /**
     * 获取所有已计算的统计数据
     */
    getStats(L, g, currentAngleRad, currentOmegaRad) {
        const energy = this.getEnergy(currentAngleRad, currentOmegaRad, L, g);
        return {
            period: this.getPeriod(),
            frequency: this.getFrequency(),
            amplitude: this.getAmplitude(),
            omega: currentOmegaRad,
            ek: energy.ek,
            ep: energy.ep,
            totalEnergy: energy.total,
            theoreticalPeriod: this.getTheoreticalPeriod(L, g),
            periodError: this.getPeriodError(L, g),
            damping: this.getDampingCoefficient()
        };
    }

    /**
     * 导出数据为 CSV 格式
     * @returns {string}
     */
    exportCSV() {
        let csv = 'Time(s),Angle(deg)\n';
        this.angleHistory.forEach(p => {
            csv += `${p.time.toFixed(4)},${p.angle.toFixed(4)}\n`;
        });
        return csv;
    }
}
