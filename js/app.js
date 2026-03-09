/**
 * app.js — 主应用入口
 * Tab 导航、模块初始化与协调、数据导出
 */
(function () {
    'use strict';

    // ============ 模块初始化 ============
    const charts = new PendulumCharts();
    const analysis = new PendulumAnalysis();
    const tracker = new PendulumTracker();

    let simulation = null;  // 延迟初始化
    let activeTab = 'simulation';
    let cameraStream = null;
    let cameraAnimId = null;
    let videoAnimId = null;
    let chartUpdateCounter = 0;

    // ============ DOM 引用 ============
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // Tab
    const tabBtns = $$('.tab-btn');
    const tabPanels = $$('.tab-panel');

    // Simulation controls
    const ctrlLength = $('#ctrl-length');
    const ctrlAngle = $('#ctrl-angle');
    const ctrlGravity = $('#ctrl-gravity');
    const ctrlDamping = $('#ctrl-damping');
    const valLength = $('#val-length');
    const valAngle = $('#val-angle');
    const valGravity = $('#val-gravity');
    const valDamping = $('#val-damping');

    // Camera controls
    const ctrlTolerance = $('#ctrl-tolerance');
    const valTolerance = $('#val-tolerance');
    const ctrlPivotY = $('#ctrl-pivot-y');
    const valPivotY = $('#val-pivot-y');
    const colorPreview = $('#color-preview');
    const trackingInfo = $('#tracking-info');

    // Video controls
    const ctrlVidTolerance = $('#ctrl-vid-tolerance');
    const valVidTolerance = $('#val-vid-tolerance');
    const ctrlVidPivotY = $('#ctrl-vid-pivot-y');
    const valVidPivotY = $('#val-vid-pivot-y');
    const vidColorPreview = $('#vid-color-preview');

    // Stats
    const statPeriod = $('#stat-period');
    const statFrequency = $('#stat-frequency');
    const statAmplitude = $('#stat-amplitude');
    const statOmega = $('#stat-omega');
    const statEk = $('#stat-ek');
    const statEp = $('#stat-ep');
    const theoryPeriod = $('#theory-period');
    const measuredPeriod = $('#measured-period');
    const periodError = $('#period-error');

    // ============ Tab 导航 ============
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            if (tab === activeTab) return;

            // 切换 tab 前停止当前活动
            stopAll();

            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            $(`#panel-${tab}`).classList.add('active');
            activeTab = tab;

            // 切换后初始化
            if (tab === 'simulation' && simulation) {
                simulation._resize();
                simulation.draw();
            }

            charts.clear();
            analysis.reset();
        });
    });

    // ============ 图表 Tab ============
    $$('.chart-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            $$('.chart-tab').forEach(b => b.classList.remove('active'));
            $$('.chart-panel').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            $(`#chart-${btn.dataset.chart}-panel`).classList.add('active');
        });
    });

    // ============ 模拟器 ============
    function initSimulation() {
        const canvas = $('#sim-canvas');
        simulation = new PendulumSimulation(canvas);

        simulation.onUpdate = (data) => {
            const L = simulation.L;
            const g = simulation.g;
            const energy = analysis.getEnergy(data.theta, data.omega, L, g);

            analysis.addSample(data.time, data.thetaDeg);

            // 每 3 帧更新一次图表 (性能优化)
            chartUpdateCounter++;
            if (chartUpdateCounter % 3 === 0) {
                charts.addDataPoint(data.time, data.thetaDeg, data.omega, energy.ek, energy.ep);
                charts.update();
            }

            // 每 6 帧更新一次统计面板
            if (chartUpdateCounter % 6 === 0) {
                updateDashboard(L, g, data.theta, data.omega);
            }
        };

        simulation.draw();
    }

    // 控件绑定
    function bindSimControls() {
        const updateSim = () => {
            if (!simulation) return;
            simulation.setParams({
                L: parseFloat(ctrlLength.value),
                angle: parseFloat(ctrlAngle.value),
                g: parseFloat(ctrlGravity.value),
                damping: parseFloat(ctrlDamping.value)
            });
        };

        ctrlLength.addEventListener('input', () => {
            valLength.textContent = ctrlLength.value;
            updateSim();
        });
        ctrlAngle.addEventListener('input', () => {
            valAngle.textContent = ctrlAngle.value;
            updateSim();
        });
        ctrlGravity.addEventListener('input', () => {
            valGravity.textContent = parseFloat(ctrlGravity.value).toFixed(1);
            updateSim();
        });
        ctrlDamping.addEventListener('input', () => {
            valDamping.textContent = parseFloat(ctrlDamping.value).toFixed(2);
            updateSim();
        });

        $('#btn-sim-start').addEventListener('click', () => {
            if (!simulation) initSimulation();
            simulation.setParams({
                L: parseFloat(ctrlLength.value),
                angle: parseFloat(ctrlAngle.value),
                g: parseFloat(ctrlGravity.value),
                damping: parseFloat(ctrlDamping.value)
            });
            if (!simulation.running) {
                simulation.reset();
                charts.clear();
                analysis.reset();
                chartUpdateCounter = 0;
            }
            simulation.start();
        });

        $('#btn-sim-pause').addEventListener('click', () => {
            if (simulation) simulation.pause();
        });

        $('#btn-sim-reset').addEventListener('click', () => {
            if (simulation) {
                simulation.pause();
                simulation.reset();
                simulation.draw();
            }
            charts.clear();
            analysis.reset();
            clearDashboard();
        });
    }

    // ============ 摄像头模式 ============
    function bindCameraControls() {
        const cameraVideo = $('#camera-video');
        const cameraCanvas = $('#camera-canvas');

        ctrlTolerance.addEventListener('input', () => {
            valTolerance.textContent = ctrlTolerance.value;
            tracker.tolerance = parseInt(ctrlTolerance.value);
        });
        ctrlPivotY.addEventListener('input', () => {
            valPivotY.textContent = ctrlPivotY.value + '%';
            tracker.pivotYPercent = parseInt(ctrlPivotY.value);
        });

        // 点击画面选取颜色
        cameraCanvas.addEventListener('click', (e) => {
            if (!cameraStream) return;
            const rect = cameraCanvas.getBoundingClientRect();
            const scaleX = cameraCanvas.width / rect.width;
            const scaleY = cameraCanvas.height / rect.height;
            const x = (e.clientX - rect.left) * scaleX;
            const y = (e.clientY - rect.top) * scaleY;

            // 先绘制当前帧到 canvas 以便取色
            const ctx = cameraCanvas.getContext('2d');
            ctx.drawImage(cameraVideo, 0, 0, cameraCanvas.width, cameraCanvas.height);

            const color = tracker.selectColor(cameraCanvas, Math.round(x), Math.round(y));
            colorPreview.style.background = `rgb(${color.r},${color.g},${color.b})`;
            trackingInfo.textContent = `已选取颜色 — HSV(${color.h.toFixed(0)}, ${color.s.toFixed(0)}, ${color.v.toFixed(0)})`;
            trackingInfo.classList.add('tracking');
            $('#btn-cam-track').disabled = false;
            showToast('✅ 颜色已选取，点击「开始追踪」');
        });

        // 启动摄像头
        $('#btn-cam-start').addEventListener('click', async () => {
            try {
                cameraStream = await navigator.mediaDevices.getUserMedia({
                    video: { width: { ideal: 640 }, height: { ideal: 480 } }
                });
                cameraVideo.srcObject = cameraStream;
                await cameraVideo.play();

                cameraCanvas.width = cameraVideo.videoWidth || 640;
                cameraCanvas.height = cameraVideo.videoHeight || 480;

                $('#btn-cam-start').disabled = true;
                $('#btn-cam-stop').disabled = false;
                trackingInfo.innerHTML = '<span class="tracking-dot"></span> 点击画面选取追踪颜色';

                showToast('📷 摄像头已启动，请点击画面中的摆球选取颜色');
            } catch (err) {
                showToast('❌ 无法访问摄像头: ' + err.message);
            }
        });

        // 开始追踪
        $('#btn-cam-track').addEventListener('click', () => {
            if (!tracker.colorSelected) {
                showToast('⚠️ 请先点击画面选取追踪颜色');
                return;
            }
            tracker.resetTracking();
            analysis.reset();
            charts.clear();
            chartUpdateCounter = 0;
            tracker.tracking = true;
            cameraTrackLoop();
            showToast('🎯 开始追踪单摆运动...');
        });

        // 停止
        $('#btn-cam-stop').addEventListener('click', () => {
            stopCamera();
        });
    }

    function cameraTrackLoop() {
        if (!tracker.tracking || !cameraStream) return;

        const cameraVideo = $('#camera-video');
        const cameraCanvas = $('#camera-canvas');
        const result = tracker.processFrame(cameraVideo, cameraCanvas);

        if (result) {
            analysis.addSample(result.time, result.angleDeg);

            // 虚拟摆长 (用像素长度模拟米)
            const virtualL = tracker.getEstimatedLength() / 200;
            const g = 9.81;
            const energy = analysis.getEnergy(result.angle, result.omega, virtualL, g);

            chartUpdateCounter++;
            if (chartUpdateCounter % 3 === 0) {
                charts.addDataPoint(result.time, result.angleDeg, result.omega, energy.ek, energy.ep);
                charts.update();
            }
            if (chartUpdateCounter % 6 === 0) {
                updateDashboard(virtualL, g, result.angle, result.omega);
            }
        }

        cameraAnimId = requestAnimationFrame(cameraTrackLoop);
    }

    function stopCamera() {
        tracker.tracking = false;
        if (cameraAnimId) {
            cancelAnimationFrame(cameraAnimId);
            cameraAnimId = null;
        }
        if (cameraStream) {
            cameraStream.getTracks().forEach(t => t.stop());
            cameraStream = null;
        }
        $('#camera-video').srcObject = null;
        $('#btn-cam-start').disabled = false;
        $('#btn-cam-track').disabled = true;
        $('#btn-cam-stop').disabled = true;
        trackingInfo.innerHTML = '<span class="tracking-dot"></span> 点击画面选取追踪颜色';
        trackingInfo.classList.remove('tracking');
    }

    // ============ 视频分析模式 ============
    function bindVideoControls() {
        const videoPlayer = $('#video-player');
        const videoCanvas = $('#video-canvas');
        const uploadOverlay = $('#upload-overlay');
        const videoInput = $('#video-input');

        ctrlVidTolerance.addEventListener('input', () => {
            valVidTolerance.textContent = ctrlVidTolerance.value;
            tracker.tolerance = parseInt(ctrlVidTolerance.value);
        });
        ctrlVidPivotY.addEventListener('input', () => {
            valVidPivotY.textContent = ctrlVidPivotY.value + '%';
            tracker.pivotYPercent = parseInt(ctrlVidPivotY.value);
        });

        // 文件上传
        $('#btn-upload').addEventListener('click', () => videoInput.click());
        uploadOverlay.addEventListener('click', (e) => {
            if (e.target === uploadOverlay || e.target.tagName === 'P' || e.target.tagName === 'svg') {
                videoInput.click();
            }
        });

        // 拖放
        uploadOverlay.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadOverlay.style.borderColor = 'var(--accent-1)';
        });
        uploadOverlay.addEventListener('dragleave', () => {
            uploadOverlay.style.borderColor = '';
        });
        uploadOverlay.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadOverlay.style.borderColor = '';
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('video/')) {
                loadVideo(file);
            }
        });

        videoInput.addEventListener('change', () => {
            if (videoInput.files[0]) loadVideo(videoInput.files[0]);
        });

        function loadVideo(file) {
            const url = URL.createObjectURL(file);
            videoPlayer.src = url;
            videoPlayer.load();
            videoPlayer.addEventListener('loadeddata', () => {
                videoCanvas.width = videoPlayer.videoWidth;
                videoCanvas.height = videoPlayer.videoHeight;
                uploadOverlay.classList.add('hidden');
                $('#btn-vid-play').disabled = false;
                $('#btn-vid-reset').disabled = false;
                showToast('✅ 视频已加载，请点击画面选取追踪颜色');

                // 绘制第一帧
                const ctx = videoCanvas.getContext('2d');
                ctx.drawImage(videoPlayer, 0, 0, videoCanvas.width, videoCanvas.height);
            }, { once: true });
        }

        // 点击选取颜色
        videoCanvas.addEventListener('click', (e) => {
            if (!videoPlayer.src) return;
            const rect = videoCanvas.getBoundingClientRect();
            const scaleX = videoCanvas.width / rect.width;
            const scaleY = videoCanvas.height / rect.height;
            const x = (e.clientX - rect.left) * scaleX;
            const y = (e.clientY - rect.top) * scaleY;

            const ctx = videoCanvas.getContext('2d');
            ctx.drawImage(videoPlayer, 0, 0, videoCanvas.width, videoCanvas.height);

            const color = tracker.selectColor(videoCanvas, Math.round(x), Math.round(y));
            vidColorPreview.style.background = `rgb(${color.r},${color.g},${color.b})`;
            showToast(`✅ 颜色已选取 — HSV(${color.h.toFixed(0)}, ${color.s.toFixed(0)}, ${color.v.toFixed(0)})`);
        });

        // 播放分析
        $('#btn-vid-play').addEventListener('click', () => {
            if (!tracker.colorSelected) {
                showToast('⚠️ 请先点击画面选取追踪颜色');
                return;
            }
            tracker.resetTracking();
            analysis.reset();
            charts.clear();
            chartUpdateCounter = 0;
            tracker.tracking = true;
            videoPlayer.play();
            tracker.startTime = performance.now() / 1000;
            videoTrackLoop();
            $('#btn-vid-pause').disabled = false;
            showToast('🎬 开始视频分析...');
        });

        // 暂停
        $('#btn-vid-pause').addEventListener('click', () => {
            videoPlayer.pause();
            tracker.tracking = false;
            if (videoAnimId) {
                cancelAnimationFrame(videoAnimId);
                videoAnimId = null;
            }
        });

        // 重置
        $('#btn-vid-reset').addEventListener('click', () => {
            videoPlayer.pause();
            videoPlayer.currentTime = 0;
            tracker.tracking = false;
            if (videoAnimId) {
                cancelAnimationFrame(videoAnimId);
                videoAnimId = null;
            }
            analysis.reset();
            charts.clear();
            clearDashboard();

            // 重新绘制第一帧
            setTimeout(() => {
                const ctx = videoCanvas.getContext('2d');
                ctx.drawImage(videoPlayer, 0, 0, videoCanvas.width, videoCanvas.height);
            }, 100);
        });

        function videoTrackLoop() {
            if (!tracker.tracking || videoPlayer.paused || videoPlayer.ended) {
                if (videoPlayer.ended) {
                    showToast('✅ 视频分析完成');
                    tracker.tracking = false;
                }
                return;
            }

            const result = tracker.processFrame(videoPlayer, videoCanvas);

            if (result) {
                analysis.addSample(result.time, result.angleDeg);
                const virtualL = tracker.getEstimatedLength() / 200;
                const g = 9.81;
                const energy = analysis.getEnergy(result.angle, result.omega, virtualL, g);

                chartUpdateCounter++;
                if (chartUpdateCounter % 3 === 0) {
                    charts.addDataPoint(result.time, result.angleDeg, result.omega, energy.ek, energy.ep);
                    charts.update();
                }
                if (chartUpdateCounter % 6 === 0) {
                    updateDashboard(virtualL, g, result.angle, result.omega);
                }
            }

            videoAnimId = requestAnimationFrame(videoTrackLoop);
        }
    }

    // ============ 仪表盘更新 ============
    function updateDashboard(L, g, thetaRad, omegaRad) {
        const stats = analysis.getStats(L, g, thetaRad, omegaRad);

        // 统计卡片
        statPeriod.textContent = stats.period ? stats.period.toFixed(3) : '—';
        statFrequency.textContent = stats.frequency ? stats.frequency.toFixed(3) : '—';
        statAmplitude.textContent = stats.amplitude ? stats.amplitude.toFixed(1) : '—';
        statOmega.textContent = stats.omega ? stats.omega.toFixed(3) : '—';
        statEk.textContent = stats.ek.toFixed(4);
        statEp.textContent = stats.ep.toFixed(4);

        // 理论 vs 实测
        theoryPeriod.textContent = stats.theoreticalPeriod.toFixed(4) + ' s';
        measuredPeriod.textContent = stats.period ? stats.period.toFixed(4) + ' s' : '—';
        periodError.textContent = stats.periodError !== null ? stats.periodError.toFixed(2) + '%' : '—';
    }

    function clearDashboard() {
        [statPeriod, statFrequency, statAmplitude, statOmega, statEk, statEp].forEach(el => { el.textContent = '—'; });
        theoryPeriod.textContent = '—';
        measuredPeriod.textContent = '—';
        periodError.textContent = '—';
    }

    // ============ 停止一切 ============
    function stopAll() {
        if (simulation) simulation.pause();
        stopCamera();
        tracker.tracking = false;
        if (videoAnimId) {
            cancelAnimationFrame(videoAnimId);
            videoAnimId = null;
        }
        const videoPlayer = $('#video-player');
        if (videoPlayer) videoPlayer.pause();
    }

    // ============ 数据导出 ============
    $('#btn-export').addEventListener('click', () => {
        let csv = '';
        if (activeTab === 'simulation') {
            csv = analysis.exportCSV();
        } else {
            csv = tracker.exportCSV();
        }

        if (!csv || csv.split('\n').length <= 2) {
            showToast('⚠️ 暂无数据可导出');
            return;
        }

        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pendulum_data_${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('📥 数据已导出为 CSV');
    });

    // ============ 全屏 ============
    $('#btn-fullscreen').addEventListener('click', () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    });

    // ============ Toast ============
    function showToast(msg) {
        const toast = $('#toast');
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // ============ 初始化 ============
    function init() {
        initSimulation();
        bindSimControls();
        bindCameraControls();
        bindVideoControls();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
