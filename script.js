// status aplikasi
let model;
let daftarKelas = [];
let stream = null;
let adaGambar = false;

// elemen dari html
const inputGambar = document.getElementById("pilih-gambar");
const pratinjau = document.getElementById("foto-sampah");
const kotakHasil = document.getElementById("hasil");
const btnAnalisis = document.getElementById("cek-sekarang");
const layarKamera = document.getElementById("layar-kamera");
const btnBukaKamera = document.getElementById("buka-kamera");
const btnStop = document.getElementById("tutup-kamera");
const btnFoto = document.getElementById("ambil-foto");
const areaKamera = document.getElementById("area-kamera");
const areaPratinjau = document.getElementById("area-lihat");
const statusModel = document.getElementById("status-ai");
const teksPetunjuk = document.getElementById("petunjuk");
const btnHapus = document.getElementById("hapus-gambar");

btnAnalisis.disabled = true;
btnStop.disabled = true;
btnFoto.disabled = true;

// saran daur ulang, dicocokkan lewat kata kunci di nama kelas
// (sesuaikan dengan isi class_names.txt)
const panduanDaurUlang = [
  {
    keys: ["plastic", "plastik"],
    title: "Sampah plastik",
    steps:
      "Bersihkan sisa isi, keringkan, lalu pisahkan berdasarkan jenis plastik. Setorkan ke bank sampah atau fasilitas daur ulang yang menerima plastik.",
  },
  {
    keys: ["paper", "cardboard", "kertas", "karton"],
    title: "Sampah kertas",
    steps:
      "Pastikan kertas kering dan bebas dari sisa makanan atau minyak. Lipat atau ikat agar mudah dikumpulkan untuk didaur ulang.",
  },
  {
    keys: ["metal", "logam", "aluminium", "can"],
    title: "Sampah logam",
    steps:
      "Kosongkan dan bilas wadah logam. Pisahkan dari sampah lain, kemudian setorkan ke pengepul atau fasilitas daur ulang logam.",
  },
  {
    keys: ["glass", "kaca"],
    title: "Sampah kaca",
    steps:
      "Pisahkan kaca dari material lain dan tangani dengan hati-hati. Gunakan wadah kokoh dan ikuti ketentuan penerimaan fasilitas daur ulang setempat.",
  },
  {
    keys: ["organic", "food", "sisa makanan", "organik"],
    title: "Sampah organik",
    steps:
      "Pisahkan dari sampah anorganik. Sisa sayur dan buah dapat diolah menjadi kompos apabila kondisinya sesuai.",
  },
  {
    keys: ["textile", "clothes", "kain", "tekstil"],
    title: "Sampah tekstil",
    steps:
      "Jika masih layak, gunakan kembali atau donasikan. Kain yang sudah tidak layak dapat disalurkan ke pengolah tekstil yang menerima material tersebut.",
  },
  {
    keys: ["trash", "residual", "other", "sampah residu", "lain"],
    title: "Sampah residu / campuran",
    steps:
      "Periksa apakah ada bagian yang masih bisa dipakai ulang atau dipisahkan. Jika tidak dapat didaur ulang, buang melalui fasilitas pengelolaan residu setempat.",
  },
];

// cari saran yang kata kuncinya ada di nama kelas
function cariPanduan(label) {
  const teks = String(label || "").toLowerCase();

  for (let i = 0; i < panduanDaurUlang.length; i++) {
    const panduan = panduanDaurUlang[i];

    for (let k = 0; k < panduan.keys.length; k++) {
      if (teks.includes(panduan.keys[k])) {
        return panduan;
      }
    }
  }

  // kalau tidak ada yang cocok, pakai saran umum
  return {
    title: "Panduan pengelolaan",
    steps:
      "Periksa simbol atau bahan penyusun benda. Pisahkan material yang dapat digunakan kembali, dan tanyakan kepada bank sampah atau fasilitas daur ulang setempat mengenai kategori ini.",
  };
}

// ubah tulisan petunjuk dan warna titiknya
function ubahPetunjuk(pesan, siap) {
  if (teksPetunjuk) {
    teksPetunjuk.textContent = pesan;
  }

  const titik = document.querySelector(".titik-siap");
  if (titik) {
    if (siap === true) {
      titik.classList.add("siap");
    } else {
      titik.classList.remove("siap");
    }
  }
}

// tampilkan pesan di kotak hasil
function tampilkanPesan(pesan, jenisPesan) {
  let ikon = "✧";
  let judul = "EcoLens update";

  if (jenisPesan === "error") {
    ikon = "!";
    judul = "Terjadi kendala";
  }

  kotakHasil.className = "kotak-hasil";
  kotakHasil.innerHTML = `<div class="ikon-hasil">${ikon}</div><div><b>${judul}</b><p>${pesan}</p></div>`;
}

// load model + daftar kategori
async function muatModel() {
  try {
    statusModel.textContent = "Menghubungkan model AI...";
    tampilkanPesan("Sedang memuat model klasifikasi. Mohon tunggu sebentar.");
    if (typeof tf === "undefined") {
      throw new Error("TensorFlow.js tidak ditemukan.");
    }

    model = await tf.loadGraphModel(new URL("./model/model.json", window.location.href).href);

    const res = await fetch("./model/class_names.txt");
    if (!res.ok) {
      throw new Error("class_names.txt tidak ditemukan");
    }

    const isiFile = await res.text();
    const baris = isiFile.split("\n");

    // simpan tiap baris yang tidak kosong
    daftarKelas = [];
    for (let i = 0; i < baris.length; i++) {
      const nama = baris[i].trim();
      if (nama !== "") {
        daftarKelas.push(nama);
      }
    }

    if (daftarKelas.length !== 9) {
      throw new Error("Jumlah kategori harus 9");
    }

    btnAnalisis.disabled = !adaGambar;
    statusModel.textContent = "AI model ready";
    tampilkanPesan("Model AI berhasil dimuat. Ambil foto atau unggah gambar untuk memulai.");
    console.log("Model berhasil dimuat. Kategori:", daftarKelas);
  } catch (err) {
    console.error("Model Error:", err);
    model = null;
    btnAnalisis.disabled = true;
    statusModel.textContent = "AI model unavailable";
    tampilkanPesan(
      "Model gagal dimuat: " + err.message + ". Pastikan folder model tersedia.",
      "error",
    );
  }
}

// kamera
btnBukaKamera.addEventListener("click", async function () {
  try {
    // cek apakah kameranya masih hidup
    let masihHidup = false;
    if (stream) {
      const daftarVideo = stream.getVideoTracks();
      for (let i = 0; i < daftarVideo.length; i++) {
        if (daftarVideo[i].readyState === "live") {
          masihHidup = true;
        }
      }
    }

    if (masihHidup) {
      await layarKamera.play();
      areaKamera.style.display = "block";
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Browser tidak mendukung akses kamera. Gunakan HTTPS atau localhost.");
    }

    btnBukaKamera.disabled = true;
    tampilkanPesan("Meminta izin akses kamera...");
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    layarKamera.srcObject = stream;
    await layarKamera.play();
    layarKamera.style.display = "block";
    areaKamera.style.display = "block";
    btnStop.disabled = false;
    btnFoto.disabled = false;
    ubahPetunjuk("Kamera aktif. Arahkan ke objek sampah.", true);
    tampilkanPesan("Kamera aktif. Posisikan sampah di dalam frame, lalu tekan Capture Photo.");
  } catch (err) {
    console.error("Camera Error:", err);
    btnBukaKamera.disabled = false;
    tampilkanPesan("Kamera gagal dibuka: " + err.message, "error");
  }
});

function matikanKamera() {
  if (stream) {
    const semuaTrack = stream.getTracks();
    for (let i = 0; i < semuaTrack.length; i++) {
      semuaTrack[i].stop();
    }
    stream = null;
  }
  layarKamera.srcObject = null;
  layarKamera.pause();
  layarKamera.style.display = "none";
  areaKamera.style.display = "none";
  btnBukaKamera.disabled = false;
  btnStop.disabled = true;
  btnFoto.disabled = true;
}

btnStop.addEventListener("click", function () {
  matikanKamera();
  tampilkanPesan("Kamera telah dimatikan.");
});

// ambil foto dari video
btnFoto.addEventListener("click", function () {
  if (!stream || !layarKamera.videoWidth) {
    tampilkanPesan("Kamera belum siap. Coba tunggu beberapa saat.", "error");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = layarKamera.videoWidth;
  canvas.height = layarKamera.videoHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(layarKamera, 0, 0, canvas.width, canvas.height);
  const foto = canvas.toDataURL("image/jpeg", 0.9);

  pratinjau.onload = function () {
    pratinjau.style.display = "block";
    areaPratinjau.style.display = "block";
    adaGambar = true;
    btnAnalisis.disabled = !model;
    ubahPetunjuk("Foto siap dianalisis.", true);
    tampilkanPesan("Foto berhasil diambil. Tekan Analyze with AI untuk melihat hasil.");
  };
  pratinjau.src = foto;
  layarKamera.pause();
  inputGambar.value = "";
});

// upload dari galeri
inputGambar.addEventListener("change", function () {
  const file = this.files[0];
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    tampilkanPesan("File harus berupa gambar JPG, PNG, atau WEBP.", "error");
    inputGambar.value = "";
    return;
  }
  const urlGambar = URL.createObjectURL(file);
  pratinjau.onload = function () {
    pratinjau.style.display = "block";
    areaPratinjau.style.display = "block";
    adaGambar = true;
    btnAnalisis.disabled = !model;
    ubahPetunjuk("Gambar siap dianalisis.", true);
    tampilkanPesan("Gambar berhasil dipilih. Tekan Analyze with AI untuk melanjutkan.");
    URL.revokeObjectURL(urlGambar);
  };
  pratinjau.onerror = function () {
    tampilkanPesan("Gambar gagal ditampilkan. Coba pilih file lain.", "error");
    URL.revokeObjectURL(urlGambar);
  };
  pratinjau.src = urlGambar;
  matikanKamera();
});

// hapus gambar, balik ke awal
btnHapus.addEventListener("click", function () {
  pratinjau.removeAttribute("src");
  pratinjau.style.display = "none";
  areaPratinjau.style.display = "none";
  inputGambar.value = "";
  adaGambar = false;
  btnAnalisis.disabled = true;
  ubahPetunjuk("Menunggu gambar untuk dianalisis");
  tampilkanPesan("Pilih atau ambil foto sampah untuk memulai pemindaian.");
});

// proses analisis
btnAnalisis.addEventListener("click", async function () {
  if (!model) {
    tampilkanPesan("Model AI belum siap. Pastikan model sudah berhasil dimuat.", "error");
    return;
  }
  if (!adaGambar || !pratinjau.complete || pratinjau.naturalWidth === 0) {
    tampilkanPesan("Silakan ambil foto atau upload gambar terlebih dahulu.", "error");
    return;
  }

  let input;
  let output;
  try {
    btnAnalisis.disabled = true;
    btnAnalisis.innerHTML = '<span class="putaran-tunggu"></span> Analyzing...';
    tampilkanPesan("AI sedang memeriksa gambar dan menentukan kategori sampah.");
    // ubah gambar jadi angka supaya bisa dibaca model
    input = tf.tidy(function () {
      const piksel = tf.browser.fromPixels(pratinjau);
      const diperkecil = piksel.resizeBilinear([128, 128]); // samakan dengan training
      const desimal = diperkecil.toFloat();
      return desimal.expandDims(0); // model minta bentuk [1, 128, 128, 3]
    });

    output = model.predict(input);
    const skor = await output.data();

    // cari skor paling tinggi
    let terbesar = 0;
    for (let i = 1; i < skor.length; i++) {
      if (skor[i] > skor[terbesar]) {
        terbesar = i;
      }
    }

    const jenis = daftarKelas[terbesar];
    const persen = (skor[terbesar] * 100).toFixed(2);
    const panduan = cariPanduan(jenis);

    // lebar bar harus di antara 0 sampai 100
    let lebarBar = Number(persen);
    if (lebarBar < 0) {
      lebarBar = 0;
    }
    if (lebarBar > 100) {
      lebarBar = 100;
    }

    kotakHasil.className = "kotak-hasil hasil-berhasil";
    kotakHasil.innerHTML = `
      <div class="ikon-hasil">✓</div>
      <div class="isi-hasil">
        <h3>Analysis complete</h3>
        <p>EcoLens mengenali gambar ini sebagai:</p>
        <div class="jenis-sampah">${jenis}</div>
        <p>AI confidence · <b>${persen}%</b></p>
        <div class="garis-keyakinan"><div class="isi-keyakinan" style="width:${lebarBar}%"></div></div>
        <div class="saran">
          <strong>♻ ${panduan.title} · Recycling recommendation</strong>
          <p>${panduan.steps}</p>
        </div>
        <p style="margin-top:10px">Catatan: hasil AI merupakan prediksi visual. Periksa kondisi dan bahan benda sebelum memilahnya.</p>
      </div>`;
    ubahPetunjuk("Analisis selesai.", true);
    console.log("Hasil:", jenis, "Confidence:", persen + "%");
  } catch (err) {
    console.error("Prediction Error:", err);
    tampilkanPesan("Terjadi kesalahan saat menganalisis gambar: " + err.message, "error");
  } finally {
    if (input) {
      input.dispose();
    }
    if (output) {
      output.dispose();
    }
    btnAnalisis.disabled = !model || !adaGambar;
    btnAnalisis.innerHTML = "<span>✳</span> Analyze with AI";
  }
});

muatModel();
window.addEventListener("beforeunload", matikanKamera);
