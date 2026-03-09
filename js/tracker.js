/**
 * tracker.js — 颜色追踪与运动识别引擎
 * 支持摄像头实时流 & 视频文件两种输入源
 */
class PendulumTracker {
    constructor() {
        // 追踪颜色 (HSV)
        this.targetHue = 0;
        this.targetSat = 100;
        this.targetVal = 100;
        this.tolerance = 40;
        this.colorSelected = false;

        // 悬挂点
        this.pivotYPercent = 10;
        this.pivotX = 0;
        this.pivotY = 0;

        // 追踪状态
        this.tracking = false;
        this.posHistory = [];  // {time, x, y}
        this.startTime = 0;

        // callbacks
        this.onTrackUpdate = null;
    }

    /**
     * 从 RGB 转换到 HSV
     */
    rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const d = max - min;
        let h = 0, s = 0, v = max;

        if (max !== 0) s = d / max;
        if (d !== 0) {
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h *= 60;
        }
        return { h, s: s * 100, v: v * 100 };
    }

    /**
     * 用户点击选取颜色
     */
    selectColor(canvas, x, y) {
        const ctx = canvas.getContext('2d');
        const pixel = ctx.getImageData(x, y, 1, 1).data;
        const hsv = this.rgbToHsv(pixel[0], pixel[1], pixel[2]);
        this.targetHue = hsv.h;
        this.targetSat = hsv.s;
        this.targetVal = hsv.v;
        this.colorSelected = true;
        return { r: pixel[0], g: pixel[1], b: pixel[2], ...hsv };
    }

    /**
     * 从视频/摄像头帧中获取追踪目标坐标
     */
    processFrame(videoElement, overlayCanvas) {
        const ctx = overlayCanvas.getContext('2d');
        const w = overlayCanvas.width;
        const h = overlayCanvas.height;

        // 绘制视频帧到 overlay canvas
        ctx.drawImage(videoElement, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // 追踪匹配的像素
        let sumX = 0, sumY = 0, count = 0;
        const tol = this.tolerance;

        for (let py = 0; py < h; py += 2) {
            for (let px = 0; px < w; px += 2) {
                const idx = (py * w + px) * 4;
                const r = data[idx], g = data[idx + 1], b = data[idx + 2];
                const hsv = this.rgbToHsv(r, g, b);

                let hueDiff = Math.abs(hsv.h - this.targetHue);
                if (hueDiff > 180) hueDiff = 360 - hueDiff;

                if (hueDiff < tol &&
                    Math.abs(hsv.s - this.targetSat) < tol * 1.2 &&
                    Math.abs(hsv.v - this.targetVal) < tol * 1.5 &&
                    hsv.s > 15 && hsv.v > 15) {
                    sumX += px;
                    sumY += py;
                    count++;
                }
            }
        }

        // 清除之前的绘制
        ctx.drawImage(videoElement, 0, 0, w, h);

        if (count < 10) {
            return null;
        }

        const cx = sumX / count;
        const cy = sumY / count;

        // 绘制悬挂点位置
        this.pivotX = w / 2;
        this.pivotY = h * (this.pivotYPercent / 100);

        // 绘制十字标记
        ctx.strokeStyle = '#43E97B';
        ctx.lineWidth = 2;
        const crossSize = 12;
        ctx.beginPath();
        ctx.moveTo(cx - crossSize, cy);
        ctx.lineTo(cx + crossSize, cy);
        ctx.moveTo(cx, cy - crossSize);
        ctx.lineTo(cx, cy + crossSize);
        ctx.stroke();

        // 绘制追踪圆
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(67, 233, 123, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 绘制悬挂点
        ctx.beginPath();
        ctx.arc(this.pivotX, this.pivotY, 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 101, 132, 0.7)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 101, 132, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 绘制连接线
        ctx.beginPath();
        ctx.moveTo(this.pivotX, this.pivotY);
        ctx.lineTo(cx, cy);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 计算角度
        const dx = cx - this.pivotX;
        const dy = cy - this.pivotY;
        const angle = Math.atan2(dx, dy); // 与垂直方向的角度

        // 绘制角度信息
        ctx.font = '13px Inter';
        ctx.fillStyle = 'rgba(67, 233, 123, 0.9)';
        ctx.textAlign = 'left';
        ctx.fillText(`θ = ${(angle * 180 / Math.PI).toFixed(1)}°`, cx + 24, cy - 5);

        // 记录位置
        const now = (performance.now() / 1000) - this.startTime;
        this.posHistory.push({ time: now, x: cx, y: cy, angle });

        if (this.posHistory.length > 3000) {
            this.posHistory.shift();
        }

        // 计算角速度
        let omega = 0;
        if (this.posHistory.length > 2) {
            const prev = this.posHistory[this.posHistory.length - 2];
            const curr = this.posHistory[this.posHistory.length - 1];
            const dt = curr.time - prev.time;
            if (dt > 0) {
                omega = (curr.angle - prev.angle) / dt;
            }
        }

        return {
            x: cx,
            y: cy,
            angle,
            angleDeg: angle * 180 / Math.PI,
            omega,
            time: now,
            pixelCount: count
        };
    }

    /**
     * 估算虚拟摆长 (像素)
     */
    getEstimatedLength() {
        if (this.posHistory.length < 2) return 200;
        const last = this.posHistory[this.posHistory.length - 1];
        const dx = last.x - this.pivotX;
        const dy = last.y - this.pivotY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    resetTracking() {
        this.posHistory = [];
        this.startTime = performance.now() / 1000;
    }

    /**
     * 导出追踪数据
     */
    exportCSV() {
        let csv = 'Time(s),X(px),Y(px),Angle(rad),AngleDeg\n';
        this.posHistory.forEach(p => {
            csv += `${p.time.toFixed(4)},${p.x.toFixed(1)},${p.y.toFixed(1)},${p.angle.toFixed(4)},${(p.angle * 180 / Math.PI).toFixed(2)}\n`;
        });
        return csv;
    }
}
