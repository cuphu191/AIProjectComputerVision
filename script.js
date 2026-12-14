
let model;
let classNames = [];

const imageInput = document.getElementById("imageInput");
const preview = document.getElementById("preview");
const result = document.getElementById("result");
const analyzeButton = document.getElementById("analyzeButton");

// Status awal tombol
analyzeButton.disabled = true;

// Memuat model AI
async function loadModel() {
    try {
        result.innerText = "Memuat model AI...";

        // Memuat TensorFlow.js GraphModel
        model = await tf.loadGraphModel("./model/model.json");

        // Membaca nama kategori sampah
        const response = await fetch("./model/class_names.txt");

        if (!response.ok) {
            throw new Error("File class_names.txt tidak ditemukan");
        }

        const text = await response.text();
        classNames = text.trim().split(/\r?\n/);

        if (classNames.length !== 9) {
            throw new Error("Jumlah kategori tidak sesuai");
        }

        // Aktifkan tombol setelah model berhasil dimuat
        analyzeButton.disabled = false;

        result.innerText =
            "AI berhasil dimuat! Silakan masukkan gambar.";

        console.log("Model berhasil dimuat!");
        console.log("Kategori:", classNames);

    } catch (error) {
        console.error("Model Error:", error);

        model = null;
        analyzeButton.disabled = true;

        result.innerText =
            "Model gagal dimuat. Periksa folder model dan koneksi internet.";
    }
}

// Memilih dan menampilkan gambar
imageInput.addEventListener("change", function () {
    const file = this.files[0];

    if (!file) {
        return;
    }

    if (!file.type.startsWith("image/")) {
        result.innerText = "File harus berupa gambar.";
        imageInput.value = "";
        return;
    }

    const imageURL = URL.createObjectURL(file);

    preview.onload = function () {
        preview.style.display = "block";
        result.innerText =
            "Gambar berhasil dipilih. Tekan Analisis Sampah.";

        URL.revokeObjectURL(imageURL);
    };

    preview.onerror = function () {
        result.innerText = "Gambar gagal ditampilkan.";
        URL.revokeObjectURL(imageURL);
    };

    preview.src = imageURL;
});

// Analisis gambar menggunakan AI
analyzeButton.addEventListener("click", async function () {

    if (!model) {
        result.innerText = "Model AI belum siap.";
        return;
    }

    if (!imageInput.files[0]) {
        result.innerText = "Silakan pilih gambar terlebih dahulu.";
        return;
    }

    try {
        analyzeButton.disabled = true;
        result.innerText = "AI sedang menganalisis gambar...";

        // Mengambil gambar dari preview
        const tensor = tf.tidy(() => {
            return tf.browser.fromPixels(preview)
                .resizeBilinear([128, 128])
                .toFloat()
                .expandDims(0);
        });

        // Melakukan prediksi
        const prediction = model.predict(tensor);

        const probabilities = await prediction.data();

        // Membersihkan tensor dari memori
        tensor.dispose();
        prediction.dispose();

        // Mencari nilai prediksi tertinggi
        let maxIndex = 0;

        for (let i = 1; i < probabilities.length; i++) {
            if (probabilities[i] > probabilities[maxIndex]) {
                maxIndex = i;
            }
        }

        const predictedClass = classNames[maxIndex];
        const confidence =
            (probabilities[maxIndex] * 100).toFixed(2);

        // Menampilkan hasil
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
            "Terjadi kesalahan saat menganalisis gambar.";

    } finally {
        analyzeButton.disabled = false;
    }
});

// Jalankan pemuatan model saat halaman dibuka
loadModel();
