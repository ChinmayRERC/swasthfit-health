//! Types shared by the Axum server and the Leptos frontend, so both sides of
//! every API call are checked by the same compiler.

use serde::{Deserialize, Serialize};

pub mod foods;

/// Hard limits enforced by the server and respected by the client.
pub mod limits {
    pub const CHAT_MAX_MESSAGES: usize = 20;
    pub const CHAT_MAX_CHARS: usize = 2_000;
    pub const CONTEXT_MAX_BYTES: usize = 4_096;
    /// Base64 image payload limit (about 1.1 MB of JPEG).
    pub const IMAGE_MAX_BASE64: usize = 1_500_000;
    pub const STATE_MAX_BYTES: usize = 512 * 1024;
    pub const MEAL_NAME_MAX: usize = 120;
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct HealthResponse {
    pub status: String,
    pub supabase: bool,
    pub ai: bool,
}

/// Public, non-secret settings the browser needs to sign in.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
pub struct PublicConfig {
    pub supabase_url: Option<String>,
    pub supabase_anon_key: Option<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ChatRole {
    User,
    Assistant,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChatMessage {
    pub role: ChatRole,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentRequest {
    pub messages: Vec<ChatMessage>,
    /// Profile and today's numbers. Treated strictly as data by the server.
    #[serde(default)]
    pub context: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentResponse {
    pub reply: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageRequest {
    /// Base64 without the `data:` prefix.
    pub image_base64: String,
    /// image/jpeg, image/png or image/webp
    pub mime: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
pub struct FoodEstimate {
    pub name: String,
    pub serving: String,
    pub calories: f64,
    pub protein: f64,
    pub carbs: f64,
    pub fat: f64,
    pub fiber: f64,
    pub confidence: f64,
    #[serde(default)]
    pub alternatives: Vec<String>,
    #[serde(default)]
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoachVisionRequest {
    pub image_base64: String,
    pub mime: String,
    pub exercise: String,
    #[serde(default)]
    pub last_cue: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoachVisionResponse {
    pub cue: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum MealType {
    Breakfast,
    #[default]
    Lunch,
    Dinner,
    Snack,
}

impl MealType {
    pub const ALL: [MealType; 4] = [MealType::Breakfast, MealType::Lunch, MealType::Dinner, MealType::Snack];
    pub fn label(self) -> &'static str {
        match self {
            MealType::Breakfast => "Breakfast",
            MealType::Lunch => "Lunch",
            MealType::Dinner => "Dinner",
            MealType::Snack => "Snack",
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum MealSource {
    #[default]
    Manual,
    Camera,
    Search,
}

/// What the client sends to store a meal. There is deliberately no user id
/// field: the server takes identity from the verified JWT only.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
pub struct NewMeal {
    pub meal_type: MealType,
    pub name: String,
    pub calories: f64,
    pub protein: f64,
    pub carbs: f64,
    pub fat: f64,
    pub fiber: f64,
    pub quantity: String,
    pub source: MealSource,
}

impl NewMeal {
    /// Returns a short reason when the meal is not acceptable.
    pub fn validate(&self) -> Result<(), &'static str> {
        let name = self.name.trim();
        if name.is_empty() || name.chars().count() > limits::MEAL_NAME_MAX {
            return Err("Meal name must be 1-120 characters");
        }
        if self.quantity.chars().count() > 60 {
            return Err("Quantity is too long");
        }
        let ok = |v: f64, max: f64| v.is_finite() && (0.0..=max).contains(&v);
        if !ok(self.calories, 10_000.0)
            || !ok(self.protein, 1_000.0)
            || !ok(self.carbs, 1_000.0)
            || !ok(self.fat, 1_000.0)
            || !ok(self.fiber, 500.0)
        {
            return Err("Nutrition values are out of range");
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct StoredMeal {
    pub id: i64,
    pub meal_type: MealType,
    pub name: String,
    pub calories: f64,
    pub protein: f64,
    pub carbs: f64,
    pub fat: f64,
    pub fiber: f64,
    pub quantity: Option<String>,
    pub source: MealSource,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct FoodItem {
    pub name: &'static str,
    pub serving: &'static str,
    pub calories: f64,
    pub protein: f64,
    pub carbs: f64,
    pub fat: f64,
    pub fiber: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OwnedFoodItem {
    pub name: String,
    pub serving: String,
    pub calories: f64,
    pub protein: f64,
    pub carbs: f64,
    pub fat: f64,
    pub fiber: f64,
}

impl From<&FoodItem> for OwnedFoodItem {
    fn from(f: &FoodItem) -> Self {
        OwnedFoodItem {
            name: f.name.into(),
            serving: f.serving.into(),
            calories: f.calories,
            protein: f.protein,
            carbs: f.carbs,
            fat: f.fat,
            fiber: f.fiber,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeleteRequest {
    /// Must be the literal string "DELETE".
    pub confirm: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ErrorBody {
    pub error: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn meal_validation() {
        let mut m = NewMeal { name: "Dal".into(), calories: 200.0, ..Default::default() };
        assert!(m.validate().is_ok());
        m.calories = -1.0;
        assert!(m.validate().is_err());
        m.calories = f64::NAN;
        assert!(m.validate().is_err());
        m.calories = 10.0;
        m.name = " ".into();
        assert!(m.validate().is_err());
    }

    #[test]
    fn food_search_finds_items() {
        assert!(!foods::search("idli", 10).is_empty());
        assert!(foods::search("", 10).len() <= 10);
    }
}
