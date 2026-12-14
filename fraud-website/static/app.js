const SCALER_CENTER = [84816.0, 22.08];
const SCALER_SCALE = [85122.5, 72.16];

let lastComputedProb = null;
let lastFeatures = null;
let soundEnabled = true;
let asciiThreatMode = false;

// 0. Interactive Gradient ASCII Horizon Background (Extended Full-Screen Horizon)
(function initGradientAsciiBackground() {
    const canvas = document.getElementById("bgNetworkCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const cellSize = 18;
    const glyphs = [" ", ".", ":", "-", "+", "*", "0", "8", "$", "#"];
    let cols = 0, rows = 0, width = 0, height = 0;
    let time = 0;

    const mouse = { x: -1000, y: -1000 };
    const ripples = [];

    window.addEventListener("mousemove", (e) => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
    });

    window.addEventListener("click", (e) => {
        const rect = canvas.getBoundingClientRect();
        ripples.push({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            born: performance.now()
        });
        if (ripples.length > 5) ripples.shift();
    });

    function resize() {
        width = canvas.width = canvas.offsetWidth || window.innerWidth;
        height = canvas.height = canvas.offsetHeight || window.innerHeight;
        cols = Math.ceil(width / cellSize);
        rows = Math.ceil(height / cellSize);
    }

    function animate() {
        time += 0.025;
        ctx.clearRect(0, 0, width, height);
        ctx.font = `600 ${cellSize - 3}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const now = performance.now();

        for (let r = 0; r < rows; r++) {
            const ny = r / rows;
            if (ny > 0.92) continue;

            for (let c = 0; c < cols; c++) {
                const nx = c / cols;
                const px = c * cellSize + cellSize / 2;
                const py = r * cellSize + cellSize / 2;

                const arch = Math.sin(nx * Math.PI) * 0.24;
                const wave = Math.sin(nx * 7 + time) * 0.045 + Math.cos(ny * 8 - time * 0.8) * 0.035;
                let intensity = (1 - ny * 1.15) + arch + wave;

                const distMouse = Math.hypot(px - mouse.x, py - mouse.y);
                if (distMouse < 160) {
                    intensity += (1 - distMouse / 160) * 0.35;
                }

                for (let k = ripples.length - 1; k >= 0; k--) {
                    const age = (now - ripples[k].born) / 1000;
                    if (age > 1.8) {
                        ripples.splice(k, 1);
                        continue;
                    }
                    const d = Math.hypot(px - ripples[k].x, py - ripples[k].y);
                    const ringRadius = age * 420;
                    const diff = Math.abs(d - ringRadius);
                    if (diff < 65) {
                        intensity += (1 - diff / 65) * (1 - age / 1.8) * 0.55;
                    }
                }

                intensity = Math.max(0, Math.min(1, intensity));
                if (intensity < 0.08) continue;

                const charIdx = Math.min(glyphs.length - 1, Math.floor(intensity * glyphs.length));
                const ch = glyphs[charIdx];
                if (ch === " ") continue;

                if (asciiThreatMode) {
                    if (intensity > 0.78) ctx.fillStyle = `rgba(254, 202, 202, ${intensity * 0.45})`;
                    else if (intensity > 0.45) ctx.fillStyle = `rgba(239, 68, 68, ${intensity * 0.38})`;
                    else ctx.fillStyle = `rgba(153, 27, 27, ${intensity * 0.32})`;
                } else {
                    if (intensity > 0.78) ctx.fillStyle = `rgba(236, 253, 245, ${intensity * 0.48})`;
                    else if (intensity > 0.45) ctx.fillStyle = `rgba(52, 211, 153, ${intensity * 0.38})`;
                    else ctx.fillStyle = `rgba(16, 185, 129, ${intensity * 0.3})`;
                }

                ctx.fillText(ch, px, py);
            }
        }

        requestAnimationFrame(animate);
    }

    window.addEventListener("resize", resize);
    resize();
    animate();
})();

// Audio Feedback (Preloaded MP3 + Formant Fallback)
const fraudMemeAudio = new Audio("./static/faaaa.mp3");
fraudMemeAudio.preload = "auto";
fraudMemeAudio.volume = 1.0;

function playFeedbackTone(type) {
    if (!soundEnabled) return;

    if (type === "declined") {
        fraudMemeAudio.pause();
        fraudMemeAudio.currentTime = 0;
        const playPromise = fraudMemeAudio.play();
        if (playPromise !== undefined) {
            playPromise.catch((err) => {
                console.warn("MP3 blocked or not found, using synth fallback:", err);
                playSynthFaaaa();
            });
        }
        return;
    }

    // Approved chime
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
    } catch (e) {}
}

function playSynthFaaaa() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const now = ctx.currentTime;

        const bufferSize = ctx.sampleRate * 0.14;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;

        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        const hpFilter = ctx.createBiquadFilter();
        hpFilter.type = "highpass";
        hpFilter.frequency.value = 1800;
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.12, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        whiteNoise.connect(hpFilter);
        hpFilter.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        whiteNoise.start(now);

        const osc = ctx.createOscillator();
        const formant = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(195, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(105, now + 0.95);

        formant.type = "bandpass";
        formant.frequency.setValueAtTime(750, now + 0.08);
        formant.Q.value = 3.5;

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.98);

        osc.connect(formant);
        formant.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + 0.08);
        osc.stop(now + 1.0);
    } catch (e) {}
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    const iconOn = document.getElementById("soundIconOn");
    const iconOff = document.getElementById("soundIconOff");
    const label = document.getElementById("soundLabel");
    if (iconOn) iconOn.classList.toggle("hidden", !soundEnabled);
    if (iconOff) iconOff.classList.toggle("hidden", soundEnabled);
    if (label) label.textContent = soundEnabled ? "SFX" : "MUTE";
}

// 1. Mouse Spotlight Effect
document.querySelectorAll(".spotlight-card").forEach(card => {
    card.addEventListener("mousemove", e => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
        card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
    });
});

// 2. 3D Tilt Virtual Card
const vCard = document.getElementById("virtualCard");
vCard.addEventListener("mousemove", e => {
    const rect = vCard.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rotateX = ((y - rect.height / 2) / (rect.height / 2)) * -8;
    const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 8;

    vCard.style.setProperty("--card-x", `${x}px`);
    vCard.style.setProperty("--card-y", `${y}px`);
    vCard.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
});

vCard.addEventListener("mouseleave", () => {
    vCard.style.transform = "rotateX(0deg) rotateY(0deg)";
});

// 3. Sync Amount & Time with Virtual Card
const amountInput = document.getElementById("Amount");
const timeInput = document.getElementById("Time");

function syncVirtualCardMeta() {
    const amt = parseFloat(amountInput.value) || 0;
    const tm = parseFloat(timeInput.value) || 0;
    document.getElementById("vcardAmount").textContent = `$${amt.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById("vcardTime").textContent = `T+${tm}s`;
}

amountInput.addEventListener("input", syncVirtualCardMeta);
timeInput.addEventListener("input", syncVirtualCardMeta);

// 4. Generate V1..V28 Inputs
const vContainer = document.getElementById("vInputsContainer");
for (let i = 1; i <= 28; i++) {
    vContainer.innerHTML += `
        <div class="input-group">
            <label for="V${i}">V${i}</label>
            <input type="number" step="any" id="V${i}" value="0" oninput="drawPcaWaveform()" required>
        </div>
    `;
}

// 5. PCA Behavioral Waveform Visualizer
function drawPcaWaveform(isAnomaly = false) {
    const canvas = document.getElementById("pcaCanvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const midY = h / 2;

    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const vals = [];
    for (let i = 1; i <= 28; i++) {
        vals.push(parseFloat(document.getElementById(`V${i}`).value) || 0);
    }

    const strokeColor = isAnomaly ? "#ef4444" : "#10b981";
    const fillColor = isAnomaly ? "rgba(239, 68, 68, 0.16)" : "rgba(16, 185, 129, 0.14)";

    ctx.beginPath();
    ctx.moveTo(0, midY);

    vals.forEach((v, idx) => {
        const x = ((idx + 1) / 29) * w;
        const clamped = Math.max(-5, Math.min(5, v));
        const y = midY - (clamped / 5) * (midY - 8);
        ctx.lineTo(x, y);
    });

    ctx.lineTo(w, midY);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = fillColor;
    ctx.fill();

    [13, 16].forEach(idx => {
        const x = ((idx + 1) / 29) * w;
        const clamped = Math.max(-5, Math.min(5, vals[idx]));
        const y = midY - (clamped / 5) * (midY - 8);
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = Math.abs(vals[idx]) > 2 ? "#ef4444" : "#34d399";
        ctx.fill();
    });
}
drawPcaWaveform();

// 6. Preset Samples + Live Swipe Simulator
const SAMPLES = {
    legit: [0, -1.3598, -0.0727, 2.5363, 1.3781, -0.3383, 0.4623, 0.2395, 0.0986, 0.3637, 0.0907, -0.5516, -0.6178, -0.9913, -0.3111, 1.4681, -0.4704, 0.2079, 0.0257, 0.4039, 0.2514, -0.0183, 0.2778, -0.1104, 0.0669, 0.1285, -0.1891, 0.1335, -0.0210, 149.62],
    fraud: [406, -2.3122, 1.9519, -1.6098, 3.9979, -0.5221, -1.4265, -2.5373, 1.3916, -2.7700, -2.7722, 3.2020, -2.8999, -0.5952, -4.2892, 0.3897, -1.1407, -2.8300, -0.0168, 0.4169, 0.1269, 0.5172, -0.0350, -0.4652, 0.3201, 0.0445, 0.1778, 0.2611, -0.1432, 0.00],
    highValueFraud: [7543, -4.3979, 4.1755, -6.3323, 4.5021, -3.8743, -1.4154, -5.5650, 3.0503, -3.8768, -7.1420, 4.7211, -6.2886, -0.7574, -6.4321, -0.3099, -6.2261, -9.8421, -3.7945, 1.9214, -0.1716, 0.8586, -0.4362, -0.0535, 0.2524, -0.6574, -0.8271, 0.8495, 0.5280, 1299.00],
    coffeePurchase: [1240, 1.1918, 0.2661, 0.1664, 0.4481, 0.0600, -0.0823, -0.0788, 0.0851, -0.2554, -0.1669, 1.6127, 1.0652, 0.4890, -0.1437, 0.6355, 0.4639, -0.1148, -0.1833, -0.1457, -0.0690, -0.2257, -0.6386, 0.1012, -0.3398, 0.1671, 0.1258, -0.0089, 0.0147, 12.50]
};

function fillArrayToForm(values) {
    document.getElementById("Time").value = values[0];
    for (let i = 1; i <= 28; i++) {
        document.getElementById(`V${i}`).value = values[i];
    }
    document.getElementById("Amount").value = values[29];
    syncVirtualCardMeta();
    const isSpike = values[14] < -2.0;
    drawPcaWaveform(isSpike);
    document.getElementById("waveStatus").textContent = isSpike ? "ANOMALY SPIKE" : "NORMAL VECTOR";
}

function fillPreset(type) {
    fillArrayToForm(SAMPLES[type]);
}

let swipeIndex = 0;
function simulateRandomStream() {
    const keys = ["coffeePurchase", "highValueFraud", "legit", "fraud"];
    const selected = SAMPLES[keys[swipeIndex % keys.length]];
    swipeIndex++;
    fillArrayToForm(selected);
    document.getElementById("predictForm").dispatchEvent(new Event("submit"));
}

function parseCsvRow() {
    const raw = document.getElementById("csvRowInput").value.trim();
    const parts = raw.split(",").map(v => parseFloat(v.trim()));
    if (parts.length < 30 || parts.slice(0, 30).some(isNaN)) {
        notify("Please enter 30 valid comma-separated numbers (Time, V1..V28, Amount).");
        return;
    }
    fillArrayToForm(parts);
}

// 7. Tabs & Accordion
function switchTab(tab, btn) {
    document.querySelectorAll(".segment-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`${tab}-tab`).classList.add("active");
    document.getElementById("segmentIndicator").style.transform = tab === "batch" ? "translateX(100%)" : "translateX(0%)";
}

function toggleAccordion() {
    document.querySelector(".accordion").classList.toggle("open");
}

// 8. Threshold Slider
const slider = document.getElementById("thresholdSlider");
slider.addEventListener("input", () => {
    const val = parseFloat(slider.value);
    document.getElementById("thresholdValue").textContent = val.toFixed(2);
    const modeLabel = document.getElementById("policyMode");
    if (val < 0.35) modeLabel.textContent = "Strict";
    else if (val > 0.65) modeLabel.textContent = "Lenient";
    else modeLabel.textContent = "Balanced";

    if (lastComputedProb !== null && lastFeatures !== null) {
        renderVerdict(lastComputedProb, val, null, lastFeatures, false);
    }
});

// 9. Inference & Explainable Risk Signals
function runModelOnRow(rawFeatures) {
    const x = [...rawFeatures];
    x[0] = (x[0] - SCALER_CENTER[0]) / SCALER_SCALE[0];
    x[29] = (x[29] - SCALER_CENTER[1]) / SCALER_SCALE[1];
    return xgbPredict(x);
}

function renderDeviationBars(features) {
    const keyDrivers = [
        { label: "PCA V14 (Primary Anomaly)", val: features[14], max: 8 },
        { label: "PCA V17 (Behavioral Shift)", val: features[17], max: 10 },
        { label: "PCA V4 (Velocity Index)", val: features[4], max: 6 }
    ];

    document.getElementById("deviationBars").innerHTML = keyDrivers.map(d => {
        const pct = Math.min(100, Math.round((Math.abs(d.val) / d.max) * 100));
        const isHigh = Math.abs(d.val) > 2.2;
        const barColor = isHigh ? "#ef4444" : "#10b981";
        return `
            <div class="dev-row">
                <div class="dev-meta">
                    <span>${d.label}</span>
                    <span style="color:${barColor}; font-weight:600;">${d.val >= 0 ? "+" : ""}${d.val.toFixed(2)}</span>
                </div>
                <div class="dev-track">
                    <div class="dev-fill" style="width:${pct}%; background:${barColor};"></div>
                </div>
            </div>
        `;
    }).join("");
}

function generateRiskSignals(features, isFraud) {
    const signals = [];
    const amount = features[29];
    const v14 = features[14];

    if (amount === 0) {
        signals.push({ type: "danger", text: "Zero-dollar probe ($0.00) — typical automated card-testing attack" });
    } else if (amount > 1000) {
        signals.push({ type: "danger", text: `High-ticket charge ($${amount.toFixed(2)}) exceeds standard velocity` });
    } else {
        signals.push({ type: "safe", text: `Normal merchant ticket amount ($${amount.toFixed(2)})` });
    }

    if (v14 < -2.0) {
        signals.push({ type: "danger", text: `Critical negative deviation in V14 (${v14.toFixed(2)})` });
    } else {
        signals.push({ type: "safe", text: "Behavioral PCA envelope matches cardholder history" });
    }

    return signals;
}

function animateValue(el, start, end, duration, suffix = "%") {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        el.textContent = (start + (end - start) * easeOut).toFixed(2) + suffix;
        if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
}

function renderVerdict(prob, threshold, execMs, features) {
    const isFraud = prob >= threshold;
    const probPercent = prob * 100;

    document.getElementById("resultPlaceholder").classList.add("hidden");
    document.getElementById("resultBox").classList.remove("hidden");

    if (execMs !== null) {
        document.getElementById("execTimeTag").textContent = `${execMs}ms`;
        document.getElementById("latencyBadge").textContent = `${execMs}ms`;
    }

    asciiThreatMode = isFraud;
    document.body.classList.toggle("threat-active", isFraud);
    vCard.classList.remove("state-legit", "state-fraud");
    void vCard.offsetWidth;

    if (isFraud) {
        vCard.classList.add("state-fraud");
        document.getElementById("vcardStatus").textContent = "CARD FROZEN • BLOCKED";
    } else {
        vCard.classList.add("state-legit");
        document.getElementById("vcardStatus").textContent = "VERIFIED • APPROVED";
    }

    drawPcaWaveform(isFraud);

    const arcLength = 251.2;
    const gaugeFill = document.getElementById("gaugeFill");
    gaugeFill.style.strokeDashoffset = arcLength - (prob * arcLength);
    gaugeFill.style.stroke = isFraud ? "#ef4444" : (prob > 0.25 ? "#f59e0b" : "#10b981");

    const probEl = document.getElementById("probValue");
    animateValue(probEl, 0, probPercent, 650, "%");
    probEl.style.color = isFraud ? "#ef4444" : "#f1f5f9";

    const banner = document.getElementById("verdictBanner");
    banner.className = "verdict-banner " + (isFraud ? "fraud" : "legit");

    document.getElementById("verdictIcon").innerHTML = isFraud
        ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
        : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;

    document.getElementById("statusBadge").textContent = isFraud ? "AUTHORIZATION DECLINED (FRAUD)" : "AUTHORIZATION APPROVED";
    document.getElementById("verdictSub").textContent = isFraud
        ? `Risk score exceeded ${threshold.toFixed(2)} threshold`
        : `Cleared under ${threshold.toFixed(2)} risk policy`;

    renderDeviationBars(features);
    const signals = generateRiskSignals(features, isFraud);
    document.getElementById("signalsList").innerHTML = signals.map(s => `
        <div class="signal-item ${s.type}">${s.text}</div>
    `).join("");
}

document.getElementById("predictForm").addEventListener("submit", (e) => {
    e.preventDefault();

    const laser = document.getElementById("cardLaser");
    laser.classList.remove("swiping");
    void laser.offsetWidth;
    laser.classList.add("swiping");

    const scanner = document.getElementById("scannerOverlay");
    scanner.classList.remove("scanning");
    void scanner.offsetWidth;
    scanner.classList.add("scanning");

    const t0 = performance.now();
    const features = [parseFloat(document.getElementById("Time").value)];
    for (let i = 1; i <= 28; i++) {
        features.push(parseFloat(document.getElementById(`V${i}`).value));
    }
    features.push(parseFloat(document.getElementById("Amount").value));

    lastFeatures = features;
    lastComputedProb = runModelOnRow(features);
    const execMs = Math.max(0.2, (performance.now() - t0)).toFixed(1);
    const threshold = parseFloat(slider.value);

    // تشغيل الصوت مباشرة لحظة الكليك
    playFeedbackTone(lastComputedProb >= threshold ? "declined" : "approved");

    setTimeout(() => renderVerdict(lastComputedProb, threshold, execMs, features), 220);
});

// 10. Batch CSV Processing & Forensic Studio
let latestFlaggedRows = [];

const dropzone = document.getElementById("dropzone");
["dragenter", "dragover"].forEach(evt => {
    dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.add("dragover"); });
});
["dragleave", "drop"].forEach(evt => {
    dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.remove("dragover"); });
});
dropzone.addEventListener("drop", e => {
    if (e.dataTransfer.files.length) {
        document.getElementById("csvFile").files = e.dataTransfer.files;
        handleFileSelect(document.getElementById("csvFile"));
    }
});

function handleFileSelect(input) {
    if (input.files.length) {
        document.getElementById("fileNameDisplay").textContent = `Selected Ledger: ${input.files[0].name}`;
    }
}

function buildSampleLedgerCsv() {
    const headers = ["Time", ...Array.from({ length: 28 }, (_, i) => `V${i + 1}`), "Amount"].join(",");
    const rand = (min, max) => min + Math.random() * (max - min);
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const legit = [SAMPLES.legit, SAMPLES.coffeePurchase];
    const fraud = [SAMPLES.fraud, SAMPLES.highValueFraud];
    const fraudShare = rand(0.08, 0.35); // changes on every click
    let time = rand(0, 5000);
    const rows = [];

    for (let i = 0; i < 60; i++) {
        const isFraud = Math.random() < fraudShare;
        const base = pick(isFraud ? fraud : legit);
        // a few rows lean toward the other class, so some land near the wire
        const other = pick(isFraud ? legit : fraud);
        const mix = Math.random() < 0.12 ? rand(0.25, 0.6) : 0;
        const row = base.map((v, k) => v + (other[k] - v) * mix + rand(-0.6, 0.6));

        time += rand(5, 400);
        const cardTest = isFraud && Math.random() < 0.5;
        const amount = cardTest ? rand(0, 5) : Math.exp(rand(0, 7.3)); // about $1 to $1,500

        rows.push([Math.round(time), ...row.slice(1, 29).map(v => v.toFixed(4)), amount.toFixed(2)].join(","));
    }
    return [headers, ...rows].join("\n");
}

function loadSampleBatchLedger() {
    const csvText = buildSampleLedgerCsv();
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const file = new File([blob], "tripwire_sample_ledger_60tx.csv", { type: "text/csv" });
    const dt = new DataTransfer();
    dt.items.add(file);
    const fileInput = document.getElementById("csvFile");
    fileInput.files = dt.files;
    handleFileSelect(fileInput);
    uploadBatch();
}

function exportBlockedCsv() {
    if (!latestFlaggedRows.length) {
        notify("No intercepted transactions available to export.");
        return;
    }
    const headers = ["Time", "Amount", "V14", "V17", "ThreatScorePct", "Status"].join(",");
    const lines = latestFlaggedRows.map(r =>
        [r.Time, r.Amount.toFixed(2), r.V14.toFixed(4), r.V17.toFixed(4), r.prob, "BLOCKED"].join(",")
    );
    const blob = new Blob([[headers, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tripwire_intercepted_alerts.csv";
    a.click();
    URL.revokeObjectURL(url);
}

function uploadBatch() {
    const fileInput = document.getElementById("csvFile");
    if (!fileInput.files.length) {
        notify("Please select or drop a CSV file first, or click Load Sample Ledger.");
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        processCsvLedgerText(e.target.result);
    };
    reader.readAsText(fileInput.files[0]);
}

let batchRows = [];
let batchScanMs = "0.0";

function processCsvLedgerText(csvText) {
    const scanStart = performance.now();
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
        notify("CSV ledger appears to be empty.");
        return;
    }

    const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
    const expected = ["Time", ...Array.from({ length: 28 }, (_, i) => `V${i + 1}`), "Amount"];
    const indices = expected.map(col => headers.indexOf(col));

    if (indices.includes(-1)) {
        notify("CSV is missing required columns (Time, V1..V28, Amount).");
        return;
    }

    const rows = [];
    for (let r = 1; r < lines.length; r++) {
        if (!lines[r].trim()) continue;
        const cols = lines[r].split(",");
        const vals = indices.map(idx => parseFloat(cols[idx]));
        if (vals.some(isNaN)) continue;
        rows.push({ vals, prob: runModelOnRow(vals) });
    }

    batchRows = rows;
    batchScanMs = Math.max(0.4, performance.now() - scanStart).toFixed(1);
    document.getElementById("batchResults").classList.remove("hidden");
    applyThreshold();
}

function applyThreshold() {
    if (!batchRows.length) return;
    const threshold = parseFloat(slider.value);
    let exposureAmount = 0, watchCount = 0;
    const points = [];
    const flagged = [];

    batchRows.forEach(({ vals, prob }, i) => {
        const state = prob >= threshold ? "fraud" : prob >= 0.25 ? "watch" : "safe";
        points.push({ i, prob, state, time: vals[0], amount: vals[29] });
        if (state === "fraud") {
            exposureAmount += vals[29];
            flagged.push({ i, Time: vals[0], Amount: vals[29], V14: vals[14], V17: vals[17], probNum: prob * 100, prob: (prob * 100).toFixed(2) });
        } else if (state === "watch") {
            watchCount++;
        }
    });

    const total = points.length;
    const fraudCount = flagged.length;
    const setText = (id, value) => { document.getElementById(id).textContent = value; };

    setText("totalCount", total.toLocaleString());
    setText("fraudCount", fraudCount.toLocaleString());
    setText("legitCount", (total - fraudCount).toLocaleString());
    setText("watchCount", watchCount.toLocaleString());
    setText("fraudRate", total ? `${((fraudCount / total) * 100).toFixed(2)}%` : "0%");
    setText("batchScanMeta", `${batchScanMs}ms`);
    setText("exposureVolume", `$${exposureAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    setText("flaggedCountTag", `${fraudCount} ${fraudCount === 1 ? "alert" : "alerts"}`);

    drawTripwire(points, threshold);
    latestFlaggedRows = flagged;
    renderFilteredBatchTable();
}

// 0% risk sits near the bottom edge, 100% near the top, so dots are never clipped
const twHeight = p => 7 + p * 86;

function drawTripwire(points, threshold) {
    // Large ledgers: draw at most ~500 dots per group to keep the page fast
    const thin = list => {
        const step = Math.max(1, Math.ceil(list.length / 500));
        return list.filter((_, k) => k % step === 0);
    };
    const shown = [
        ...thin(points.filter(p => p.state !== "fraud")),
        ...thin(points.filter(p => p.state === "fraud"))
    ];
    const last = Math.max(1, points.length - 1);

    document.getElementById("twDots").innerHTML = shown.map(p => `
        <i class="tw-dot ${p.state}" data-i="${p.i}"
           style="left:${3 + (p.i / last) * 94}%; bottom:${twHeight(p.prob)}%"
           title="Time ${p.time}, $${p.amount.toFixed(2)}, ${(p.prob * 100).toFixed(2)}%"></i>
    `).join("");

    const wire = document.getElementById("twWire");
    wire.style.bottom = `${twHeight(threshold)}%`;
    wire.classList.toggle("tripped", points.some(p => p.state === "fraud"));
    document.getElementById("twWireLabel").textContent = `Tripwire at ${Math.round(threshold * 100)}%`;

    if (shown.length < points.length) {
        document.getElementById("twCaption").textContent =
            `Showing a sample of ${shown.length} dots from ${points.length.toLocaleString()} transactions. Higher means riskier. Drag the wire, or click a dot to inspect it.`;
    } else {
        document.getElementById("twCaption").textContent =
            "Each dot is a transaction, left to right in file order. Higher means riskier. Drag the wire, or click a dot to inspect it.";
    }
}

function renderFilteredBatchTable() {
    const query = (document.getElementById("batchSearchInput")?.value || "").trim().toLowerCase();
    const sortBy = document.getElementById("batchSortSelect")?.value || "prob_desc";

    const list = latestFlaggedRows.filter(row =>
        !query ||
        String(row.Time).includes(query) ||
        row.Amount.toFixed(2).includes(query) ||
        row.prob.includes(query)
    );

    if (sortBy === "prob_desc") list.sort((a, b) => b.probNum - a.probNum);
    else if (sortBy === "amt_desc") list.sort((a, b) => b.Amount - a.Amount);
    else if (sortBy === "time_asc") list.sort((a, b) => a.Time - b.Time);

    document.getElementById("flaggedTableBody").innerHTML = list.slice(0, 50).map(row => `
        <tr data-i="${row.i}" tabindex="0">
            <td>${row.Time}</td>
            <td>$${row.Amount.toFixed(2)}</td>
            <td>${row.V14.toFixed(3)}</td>
            <td>${row.V17.toFixed(3)}</td>
            <td>
                <span class="tw-meter"><span style="width:${row.probNum}%"></span></span>
                <b class="tw-score">${row.prob}%</b>
            </td>
            <td><span class="tw-blocked">Blocked</span></td>
        </tr>
    `).join("") || `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1.25rem;">No intercepted records match your filter.</td></tr>`;
}

// Hovering a dot lights up its table row, and the other way round
["mouseover", "mouseout"].forEach(type => {
    document.getElementById("batchResults").addEventListener(type, e => {
        const el = e.target.closest("[data-i]");
        if (!el) return;
        document.querySelectorAll(`#batchResults [data-i="${el.dataset.i}"]`)
            .forEach(node => node.classList.toggle("tw-hot", type === "mouseover"));
    });
});

// 11. Themed number steppers (replace the browser's default arrows)
document.querySelectorAll('input[type="number"]').forEach(input => {
    const wrap = document.createElement("div");
    wrap.className = "num-wrap";
    input.before(wrap);
    wrap.append(input);

    const box = document.createElement("div");
    box.className = "stepper";
    [["up", 1, "Increase"], ["down", -1, "Decrease"]].forEach(([cls, dir, label]) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = cls;
        btn.tabIndex = -1; // keyboard users already have the arrow keys
        btn.setAttribute("aria-label", `${label} ${input.id}`);
        btn.addEventListener("click", () => {
            let next = (parseFloat(input.value) || 0) + dir;
            if (input.id === "Amount" || input.id === "Time") next = Math.max(0, next);
            input.value = Number(next.toFixed(6));
            input.dispatchEvent(new Event("input", { bubbles: true }));
        });
        box.append(btn);
    });
    wrap.append(box);
});

// 12. Drag the tripwire
slider.addEventListener("input", applyThreshold);

(function initWireDrag() {
    const plot = document.getElementById("twPlot");
    const grip = document.createElement("i");
    grip.className = "tw-grip";
    grip.tabIndex = 0;
    grip.setAttribute("role", "slider");
    grip.setAttribute("aria-label", "Tripwire threshold (up and down arrows)");
    grip.setAttribute("aria-valuemin", "5");
    grip.setAttribute("aria-valuemax", "95");
    document.getElementById("twWire").prepend(grip);

    const setThreshold = value => {
        slider.value = value; // the range input clamps and rounds it
        slider.dispatchEvent(new Event("input"));
        grip.setAttribute("aria-valuenow", Math.round(slider.value * 100));
    };

    grip.addEventListener("pointerdown", e => { e.preventDefault(); grip.setPointerCapture(e.pointerId); });
    grip.addEventListener("pointermove", e => {
        if (!grip.hasPointerCapture(e.pointerId)) return;
        const box = plot.getBoundingClientRect();
        const heightPct = ((box.bottom - e.clientY) / box.height) * 100;
        setThreshold((heightPct - 7) / 86);
    });
    grip.addEventListener("keydown", e => {
        const step = { ArrowUp: 0.01, ArrowDown: -0.01 }[e.key];
        if (!step) return;
        e.preventDefault();
        setThreshold(parseFloat(slider.value) + step);
    });
})();

// 13. Open a ledger transaction in Card Authorization
function openTransaction(el) {
    const row = el && batchRows[el.dataset.i];
    if (!row) return;
    switchTab("single", document.querySelector('.segment-btn[data-tab="single"]'));
    fillArrayToForm(row.vals);
    document.getElementById("predictForm").dispatchEvent(new Event("submit", { cancelable: true }));
    setTimeout(() => document.querySelector(".result-panel")?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
}

document.getElementById("batchResults").addEventListener("click", e => openTransaction(e.target.closest("[data-i]")));
document.getElementById("batchResults").addEventListener("keydown", e => {
    if (e.key === "Enter") openTransaction(e.target.closest("[data-i]"));
});

// 14. In-page messages instead of browser alerts
function notify(message) {
    let box = document.getElementById("toast");
    if (!box) {
        box = document.createElement("div");
        box.id = "toast";
        box.setAttribute("role", "status");
        document.body.append(box);
    }
    box.textContent = message;
    requestAnimationFrame(() => box.classList.add("show"));
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => box.classList.remove("show"), 4000);
}