import os
import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau, ModelCheckpoint
from sklearn.model_selection import train_test_split
import warnings
warnings.filterwarnings('ignore')

print("=" * 60)
print("TRAINING CROP DISEASE DETECTION MODEL")
print("=" * 60)

# Dataset path
dataset_path = "D:/farmer/backend/ml_training/datasets/crop_disease_dataset/color"

try:
    # Check dataset
    if not os.path.exists(dataset_path):
        raise FileNotFoundError(f"Dataset not found at {dataset_path}")
    
    class_names = sorted(os.listdir(dataset_path))
    num_classes = len(class_names)
    
    print(f"\n✅ Dataset found!")
    print(f"📊 Number of disease classes: {num_classes}")
    print(f"📊 Classes: {class_names[:10]}...")
    
    # Count images per class
    print("\n📊 Images per class:")
    for i, cls in enumerate(class_names[:5]):
        count = len(os.listdir(os.path.join(dataset_path, cls)))
        print(f"  {cls}: {count} images")
    
    # Load dataset
    print("\n📂 Loading images...")
    
    # Use smaller image size for faster training
    img_height, img_width = 224, 224
    batch_size = 32
    
    train_ds = tf.keras.preprocessing.image_dataset_from_directory(
        dataset_path,
        validation_split=0.2,
        subset="training",
        seed=123,
        image_size=(img_height, img_width),
        batch_size=batch_size
    )
    
    val_ds = tf.keras.preprocessing.image_dataset_from_directory(
        dataset_path,
        validation_split=0.2,
        subset="validation",
        seed=123,
        image_size=(img_height, img_width),
        batch_size=batch_size
    )
    
    # Optimize performance
    AUTOTUNE = tf.data.AUTOTUNE
    train_ds = train_ds.cache().prefetch(buffer_size=AUTOTUNE)
    val_ds = val_ds.cache().prefetch(buffer_size=AUTOTUNE)
    
    print(f"✅ Training batches: {len(train_ds)}")
    print(f"✅ Validation batches: {len(val_ds)}")
    
    # Data augmentation
    data_augmentation = keras.Sequential([
        layers.RandomFlip("horizontal"),
        layers.RandomRotation(0.1),
        layers.RandomZoom(0.1),
    ])
    
    # Create model
    print("\n🔧 Building model with transfer learning...")
    
    base_model = tf.keras.applications.MobileNetV2(
        input_shape=(img_height, img_width, 3),
        include_top=False,
        weights='imagenet'
    )
    base_model.trainable = False
    
    # Model architecture
    inputs = keras.Input(shape=(img_height, img_width, 3))
    x = data_augmentation(inputs)
    x = tf.keras.applications.mobilenet_v2.preprocess_input(x)
    x = base_model(x, training=False)
    x = layers.GlobalAveragePooling2D()(x)
    x = layers.Dropout(0.2)(x)
    outputs = layers.Dense(num_classes, activation='softmax')(x)
    
    model = keras.Model(inputs, outputs)
    
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=0.001),
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy']
    )
    
    model.summary()
    
    # Train
    print("\n🚀 Training model...")
    print("This may take 15-30 minutes depending on your system...\n")
    
    epochs = 15  # Increase for better accuracy
    
    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=epochs,
        verbose=1
    )
    
    # Evaluate
    val_loss, val_accuracy = model.evaluate(val_ds)
    print(f"\n✅ Training completed!")
    print(f"✅ Validation Accuracy: {val_accuracy:.2%}")
    print(f"✅ Validation Loss: {val_loss:.4f}")
    
    # Save model
    os.makedirs('trained_models', exist_ok=True)
    model_path = 'trained_models/crop_disease_model.h5'
    model.save(model_path)
    print(f"\n✅ Model saved: {model_path}")
    
    # Save class names
    with open('trained_models/class_names.txt', 'w') as f:
        for name in class_names:
            f.write(f"{name}\n")
    print("✅ Class names saved")
    
except FileNotFoundError as e:
    print(f"\n❌ {e}")
    print("Please download PlantVillage dataset and extract to:")
    
except Exception as e:
    print(f"\n❌ Error: {e}")

print("\n" + "=" * 60)
print("TRAINING COMPLETE")
print("=" * 60)