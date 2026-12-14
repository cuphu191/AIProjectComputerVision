
let model;
let classNames = [];

let cameraStream = null;
let imageReady = false;
let cameraPaused = false;

// ===============================
// ELEMENTS
// ===============================

const imageInput = document.getElementById("imageInput");
const preview = document.getElementById("preview");
const result = document.getElementById("result");
const analyzeButton = document.getElementById("analyzeButton");

const camera = document.getElementById("camera");
const startCameraButton = document.getElementById("startCamera");
const stopCameraButton = document.getElementById("stopCamera");
const captureButton = document.getElementById("captureButton");

analyzeButton.disabled = true;
stopCameraButton.disabled = true;
captureButton.disabled = true;

// ===============================
// LOAD AI MODEL
// ===============================

async function loadModel() {
    try {
        result.innerText = "Memuat model AI...";

        if (typeof tf === "undefined") {
            throw new Error("TensorFlow.js tidak ditemukan.");
        }
        model = await tf.loadGraphModel(
            new URL("./model/model.json", window.location.href).href
        );
        
        const response = await fetch("./model/class_names.txt");

        if (!response.ok) {
            throw new Error("class_names.txt tidak ditemukan");
        }

        const text = await response.text();

        classNames = text
            .split(/\r?\n/)
            .map(name => name.trim())
            .filter(name => name !== "");

        if (classNames.length !== 9) {
            throw new Error("Jumlah kategori harus 9");
        }

        analyzeButton.disabled = !imageReady;

        result.innerText =
            "AI berhasil dimuat! Silakan gunakan kamera atau upload gambar.";

        console.log("Model berhasil dimuat");
        console.log("Kategori:", classNames);

    } catch (error) {
        console.error("Model Error:", error);

        model = null;
        analyzeButton.disabled = true;

        result.innerText =
            "Model gagal dimuat: " + error.message;
    }
}

// ===============================
// START CAMERA
// ===============================

startCameraButton.addEventListener("click", async function () {

    try {

        // Jika stream masih aktif, lanjutkan video
        if (
            cameraStream &&
            cameraStream.getVideoTracks().some(
                track => track.readyState === "live"
            )
        ) {

            await camera.play();

            cameraPaused = false;

            result.innerText =
                "Kamera berjalan kembali!";

            return;
        }

        if (
            !navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia
        ) {
            throw new Error("Browser tidak mendukung akses kamera.");
        }

        result.innerText = "Meminta izin kamera...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: "environment" }
            },
            audio: false
        });

        camera.srcObject = cameraStream;

        await camera.play();

        camera.style.display = "block";

        cameraPaused = false;

        startCameraButton.disabled = true;
        stopCameraButton.disabled = false;
        captureButton.disabled = false;

        result.innerText =
            "Kamera aktif! Arahkan kamera ke sampah.";

    } catch (error) {

        console.error("Camera Error:", error);

        result.innerText =
            "Kamera gagal dibuka: " + error.message;
    }
});

// ===============================
// STOP CAMERA
// ===============================

function stopCamera() {

    if (cameraStream) {

        cameraStream.getTracks().forEach(track => {
            track.stop();
        });

        cameraStream = null;
    }

    camera.srcObject = null;

    camera.pause();

    cameraPaused = false;

    camera.style.display = "none";

    startCameraButton.disabled = false;
    stopCameraButton.disabled = true;
    captureButton.disabled = true;
}

stopCameraButton.addEventListener("click", function () {

    stopCamera();

    result.innerText = "Kamera telah dimatikan.";
});

// ===============================
// CAPTURE CAMERA IMAGE
// ===============================

captureButton.addEventListener("click", function () {

    if (!cameraStream || !camera.videoWidth) {

        result.innerText = "Kamera belum siap.";

        return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = camera.videoWidth;
    canvas.height = camera.videoHeight;

    const context = canvas.getContext("2d");

    context.drawImage(
        camera,
        0,
        0,
        canvas.width,
        canvas.height
    );

    // Simpan gambar hasil capture
    const imageData = canvas.toDataURL("image/jpeg", 0.9);

    // Tampilkan hasil capture
    preview.onload = function () {

        preview.style.display = "block";

        imageReady = true;

        analyzeButton.disabled = !model;

        result.innerText =
            "Foto berhasil diambil! Tekan Analisis Sampah.";
    };

    preview.src = imageData;

    // Freeze video tanpa mematikan kamera
    camera.pause();

    cameraPaused = true;

    // Kosongkan input upload
    imageInput.value = "";

});

// ===============================
// UPLOAD IMAGE
// ===============================

imageInput.addEventListener("change", function () {

    const file = this.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {

        result.innerText = "File harus berupa gambar.";

        imageInput.value = "";

        return;
    }

    const imageURL = URL.createObjectURL(file);

    preview.onload = function () {

        preview.style.display = "block";

        imageReady = true;

        analyzeButton.disabled = !model;

        result.innerText =
            "Gambar berhasil dipilih. Tekan Analisis Sampah.";

        URL.revokeObjectURL(imageURL);
    };

    preview.onerror = function () {

        result.innerText = "Gambar gagal ditampilkan.";

        URL.revokeObjectURL(imageURL);
    };

    preview.src = imageURL;

    // Hentikan kamera jika pengguna memilih upload
    stopCamera();

});

// ===============================
// ANALYZE IMAGE
// ===============================

analyzeButton.addEventListener("click", async function () {

    if (!model) {

        result.innerText = "Model AI belum siap.";

        return;
    }

    if (
        !imageReady ||
        !preview.complete ||
        preview.naturalWidth === 0
    ) {

        result.innerText =
            "Silakan ambil foto atau upload gambar terlebih dahulu.";

        return;
    }

    let tensor;
    let prediction;

    try {

        analyzeButton.disabled = true;

        result.innerText =
            "AI sedang menganalisis gambar...";

        tensor = tf.tidy(() => {

            return tf.browser.fromPixels(preview)
                .resizeBilinear([128, 128])
                .toFloat()
                .expandDims(0);

        });

        prediction = model.predict(tensor);

        const probabilities = await prediction.data();

        let maxIndex = 0;

        for (let i = 1; i < probabilities.length; i++) {

            if (probabilities[i] > probabilities[maxIndex]) {

                maxIndex = i;

            }
        }

        const predictedClass = classNames[maxIndex];

        const confidence =
            (probabilities[maxIndex] * 100).toFixed(2);

        result.innerHTML = `
            <h3>Hasil Analisis EcoSort AI</h3>
            <p>Jenis Sampah: <strong>${predictedClass}</strong></p>
            <p>Tingkat Keyakinan: <strong>${confidence}%</strong></p>
        `;

        console.log("Hasil:", predictedClass);
        console.log("Confidence:", confidence + "%");

    } catch (error) {

        console.error("Prediction Error:", error);

        result.innerText =
            "Terjadi kesalahan saat menganalisis gambar: " + error.message;

    } finally {

        if (tensor) tensor.dispose();

        if (prediction) prediction.dispose();

        analyzeButton.disabled = !(model && imageReady);
    }
});

// ===============================
// LOAD MODEL WHEN PAGE OPENS
// ===============================

loadModel();

// ===============================
// STOP CAMERA WHEN LEAVING PAGE
// ===============================

window.addEventListener("beforeunload", stopCamera);
