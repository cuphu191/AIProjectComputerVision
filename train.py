
import tensorflow as tf
from tensorflow.keras import layers, models
import matplotlib.pyplot as plt
import os

# Lokasi dataset
DATASET_DIR = "dataset/RealWaste/realwaste-main/RealWaste"

# Pengaturan gambar
IMG_SIZE = (128, 128)
BATCH_SIZE = 16
EPOCHS = 10

# Membaca dataset
train_data = tf.keras.utils.image_dataset_from_directory(
    DATASET_DIR,
    validation_split=0.2,
    subset="training",
    seed=123,
    image_size=IMG_SIZE,
    batch_size=BATCH_SIZE
)

val_data = tf.keras.utils.image_dataset_from_directory(
    DATASET_DIR,
    validation_split=0.2,
    subset="validation",
    seed=123,
    image_size=IMG_SIZE,
    batch_size=BATCH_SIZE
)

# Menyimpan nama kategori
class_names = train_data.class_names
print("Kategori:", class_names)

# Normalisasi gambar
normalization = layers.Rescaling(1./255)

# Membuat model CNN
model = models.Sequential([
    layers.Input(shape=(128, 128, 3)),
    normalization,

    layers.Conv2D(16, (3, 3), activation="relu"),
    layers.MaxPooling2D(),

    layers.Conv2D(32, (3, 3), activation="relu"),
    layers.MaxPooling2D(),

    layers.Conv2D(64, (3, 3), activation="relu"),
    layers.MaxPooling2D(),

    layers.Flatten(),
    layers.Dense(64, activation="relu"),
    layers.Dropout(0.3),

    layers.Dense(len(class_names), activation="softmax")
])

# Kompilasi model
model.compile(
    optimizer="adam",
    loss="sparse_categorical_crossentropy",
    metrics=["accuracy"]
)

# Menampilkan struktur model
model.summary()

# Training
history = model.fit(
    train_data,
    validation_data=val_data,
    epochs=EPOCHS
)

# Simpan model
model.save("waste_model.keras")

# Simpan nama kategori
with open("class_names.txt", "w") as file:
    file.write("\n".join(class_names))

# Grafik akurasi
plt.plot(history.history["accuracy"], label="Training Accuracy")
plt.plot(history.history["val_accuracy"], label="Validation Accuracy")
plt.xlabel("Epoch")
plt.ylabel("Accuracy")
plt.legend()
plt.savefig("training_accuracy.png")
plt.show()

print("Training selesai!")
print("Model tersimpan sebagai waste_model.keras")
