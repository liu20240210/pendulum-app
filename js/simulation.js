/**
 * simulation.js — 单摆物理模拟引擎
 * 使用四阶 Runge-Kutta 求解 θ̈ = -(g/L)sin(θ) - b·θ̇
 */
class PendulumSimulation {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.running = false;
        this.animId = null;

        // 物理参数
        this.L = 1.5;       // 摆长 m
        this.g = 9.81;      // 重力加速度
        this.damping = 0;   // 阻尼
        this.theta0 = Math.PI / 6; // 初始角度 30°

        // 状态
        this.theta = this.theta0;
        this.omega = 0;
        this.time = 0;
        this.dt = 1 / 60;

        // 渲染参数
        this.trail = [];
        this.maxTrail = 80;

        // callbacks
        this.onUpdate = null;

        this._resize();
        window.addEventListener('resize', () => this._resize());
    }

    _resize() {
        const wrapper = this.canvas.parentElement;
        this.canvas.width = wrapper.clientWidth * window.devicePixelRatio;
        this.canvas.height = wrapper.clientHeight * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.W = wrapper.clientWidth;
        this.H = wrapper.clientHeight;
        if (!this.running) this.draw();
    }

    setParams({ L, angle, g, damping }) {
        if (L !== undefined) this.L = L;
        if (angle !== undefined) this.theta0 = angle * Math.PI / 180;
        if (g !== undefined) this.g = g;
        if (damping !== undefined) this.damping = damping;
    }

    reset() {
        this.theta = this.theta0;
        this.omega = 0;
        this.time = 0;
        this.trail = [];
    }

    /**
     * RK4 求解 θ̈ = -(g/L)sin(θ) - b·ω
     */
    step() {
        const { g, L, damping, dt } = this;

        const f = (theta, omega) => {
            return -(g / L) * Math.sin(theta) - damping * omega;
        };

        const k1v = f(this.theta, this.omega);
        const k1x = this.omega;

        const k2v = f(this.theta + 0.5 * dt * k1x, this.omega + 0.5 * dt * k1v);
        const k2x = this.omega + 0.5 * dt * k1v;

        const k3v = f(this.theta + 0.5 * dt * k2x, this.omega + 0.5 * dt * k2v);
        const k3x = this.omega + 0.5 * dt * k2v;

        const k4v = f(this.theta + dt * k3x, this.omega + dt * k3v);
        const k4x = this.omega + dt * k3v;

        this.theta += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
        this.omega += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
        this.time += dt;
    }

    draw() {
        const { ctx, W, H, L, theta } = this;
        ctx.clearRect(0, 0, W, H);

        // 坐标系统
        const pivotX = W / 2;
        const pivotY = H * 0.12;
        const scale = Math.min(W, H) * 0.32 / L;
        const bobX = pivotX + L * scale * Math.sin(theta);
        const bobY = pivotY + L * scale * Math.cos(theta);
        const bobRadius = Math.max(12, Math.min(20, W * 0.025));

        // 保存轨迹
        this.trail.push({ x: bobX, y: bobY });
        if (this.trail.length > this.maxTrail) this.trail.shift();

        // 绘制轨迹
        if (this.trail.length > 2) {
            ctx.beginPath();
            ctx.moveTo(this.trail[0].x, this.trail[0].y);
            for (let i = 1; i < this.trail.length; i++) {
                ctx.lineTo(this.trail[i].x, this.trail[i].y);
            }
            ctx.strokeStyle = 'rgba(108, 99, 255, 0.15)';
            ctx.lineWidth = 2;
            ctx.stroke();

            // 渐变尾迹
            for (let i = 1; i < this.trail.length; i++) {
                const alpha = (i / this.trail.length) * 0.4;
                ctx.beginPath();
                ctx.arc(this.trail[i].x, this.trail[i].y, 2, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(108, 99, 255, ${alpha})`;
                ctx.fill();
            }
        }

        // 绘制支架
        ctx.beginPath();
        ctx.moveTo(pivotX - 40, pivotY);
        ctx.lineTo(pivotX + 40, pivotY);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();

        // 绘制悬挂点
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fill();

        // 绘制摆线
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(bobX, bobY);
        const lineGrad = ctx.createLinearGradient(pivotX, pivotY, bobX, bobY);
        lineGrad.addColorStop(0, 'rgba(255,255,255,0.5)');
        lineGrad.addColorStop(1, 'rgba(255,255,255,0.2)');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 2;
        ctx.stroke();

        // 绘制角度弧
        if (Math.abs(theta) > 0.02) {
            const arcR = 40;
            const startAngle = Math.PI / 2 - 0.001;
            const endAngle = Math.PI / 2 - theta;
            ctx.beginPath();
            ctx.arc(pivotX, pivotY, arcR, Math.min(startAngle, endAngle), Math.max(startAngle, endAngle));
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // 角度文字
            const midAngle = (startAngle + endAngle) / 2;
            const textR = arcR + 16;
            const tx = pivotX + textR * Math.cos(midAngle);
            const ty = pivotY + textR * Math.sin(midAngle);
            ctx.font = '12px Inter';
            ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
            ctx.textAlign = 'center';
            ctx.fillText(`${(theta * 180 / Math.PI).toFixed(1)}°`, tx, ty);
        }

        // 绘制摆球 (渐变)
        const bobGrad = ctx.createRadialGradient(bobX - 3, bobY - 3, 0, bobX, bobY, bobRadius);
        bobGrad.addColorStop(0, '#a78bfa');
        bobGrad.addColorStop(0.5, '#6C63FF');
        bobGrad.addColorStop(1, '#4338ca');
        ctx.beginPath();
        ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
        ctx.fillStyle = bobGrad;
        ctx.fill();

        // 高光
        ctx.beginPath();
        ctx.arc(bobX - bobRadius * 0.25, bobY - bobRadius * 0.25, bobRadius * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();

        // 阴影光晕
        ctx.beginPath();
        ctx.arc(bobX, bobY, bobRadius + 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(108, 99, 255, 0.12)';
        ctx.fill();

        // 绘制信息文字
        ctx.font = '12px Inter';
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.textAlign = 'left';
        ctx.fillText(`t = ${this.time.toFixed(2)}s`, 16, H - 16);
        ctx.textAlign = 'right';
        ctx.fillText(`L = ${this.L.toFixed(1)}m  g = ${this.g.toFixed(1)}m/s²`, W - 16, H - 16);
    }

    start() {
        if (this.running) return;
        this.running = true;
        this._loop();
    }

    pause() {
        this.running = false;
        if (this.animId) {
            cancelAnimationFrame(this.animId);
            this.animId = null;
        }
    }

    _loop() {
        if (!this.running) return;
        this.step();
        this.draw();

        if (this.onUpdate) {
            this.onUpdate({
                time: this.time,
                theta: this.theta,
                omega: this.omega,
                thetaDeg: this.theta * 180 / Math.PI
            });
        }

        this.animId = requestAnimationFrame(() => this._loop());
    }
}
