
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
import joblib
import os

print("=" * 60)
print("TRAINING CROP RECOMMENDATION MODEL")
print("=" * 60)

# Load dataset
csv_path = "datasets/crop_recommendation_dataset/crop_data.csv"

try:
    df = pd.read_csv(csv_path)
    print(f"\n✅ Dataset loaded: {len(df)} records")
    print(f"📊 Crops: {df['label'].nunique()} unique crops")
    print(f"📊 Features: {list(df.columns[:-1])}")
    print(f"📊 Crop list: {list(df['label'].unique())}")
    
    # Prepare features and target
    X = df[['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall']]
    y = df['label']
    
    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    
    print(f"\n📊 Training samples: {len(X_train)}")
    print(f"📊 Testing samples: {len(X_test)}")
    
    # Train model
    print("\n🚀 Training Random Forest Classifier...")
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=15,
        min_samples_split=5,
        random_state=42,
        n_jobs=-1
    )
    
    model.fit(X_train, y_train)
    
    # Evaluate
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    
    print(f"\n✅ Training completed!")
    print(f"✅ Accuracy: {accuracy:.2%}")
    print(f"\n📊 Classification Report:")
    print(classification_report(y_test, y_pred))
    
    # Cross-validation
    cv_scores = cross_val_score(model, X, y, cv=5)
    print(f"📊 5-Fold Cross-validation: {cv_scores.mean():.2%} (+/- {cv_scores.std()*2:.2%})")
    
    # Feature importance
    print("\n📊 Feature Importance:")
    importance = pd.DataFrame({
        'Feature': X.columns,
        'Importance': model.feature_importances_
    }).sort_values('Importance', ascending=False)
    print(importance.to_string(index=False))
    
    # Save model
    os.makedirs('trained_models', exist_ok=True)
    model_path = 'trained_models/crop_recommendation_model.pkl'
    joblib.dump(model, model_path)
    print(f"\n✅ Model saved: {model_path}")
    
    # Test prediction
    print("\n🧪 Testing sample prediction:")
    sample = np.array([[90, 42, 43, 20.87, 82.00, 6.50, 202.93]])
    pred = model.predict(sample)[0]
    proba = model.predict_proba(sample)[0]
    top_3 = np.argsort(proba)[-3:][::-1]
    
    print(f"Sample input: N=90, P=42, K=43, Temp=20.87, Humidity=82, pH=6.5, Rainfall=202.93")
    print(f"Predicted crop: {pred}")
    print("\nTop 3 recommendations:")
    for i in top_3:
        print(f"  {model.classes_[i]}: {proba[i]:.2%}")
    
except FileNotFoundError:
    print(f"\n❌ Dataset not found at: {csv_path}")
    print("Please download the crop recommendation CSV file.")
    print("Download from: https://www.kaggle.com/datasets/atharvaingle/crop-recommendation-dataset")
except Exception as e:
    print(f"\n❌ Error: {e}")

print("\n" + "=" * 60)
print("TRAINING COMPLETE")
print("=" * 60)