
import { useState } from "react"

export default function TaskCategorySuggestion({
  title,
  apiUrl,
  disabled
}) {

  const [category, setCategory] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  async function suggestCategory() {

    if (!title.trim() || isLoading) return

    setIsLoading(true)
    setError("")
    setCategory("")

    try {
      const response = await fetch(
        `${apiUrl}/ai/category`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title: title.trim()
          })
        }
      )

      if (!response.ok) {
        throw new Error("Prediction failed")
      }

      const data = await response.json()

      setCategory(data.category)

    } catch (error) {
      console.error(error)
      setError("Unable to suggest a category.")

    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="ai-suggestion-panel">

      <div>
        <p className="eyebrow">MACHINE LEARNING</p>
        <h3>AI Category Suggestion</h3>

        <p className="ai-description">
          Predict a category from your task title.
        </p>
      </div>

      <button
        type="button"
        className="ai-suggest-button"
        onClick={suggestCategory}
        disabled={
          disabled || isLoading || !title.trim()
        }
      >
        {isLoading ? "Predicting..." : "✦ Suggest Category"}
      </button>

      {category && (
        <div className="ai-result" role="status">
          <span>Suggested category</span>
          <strong>{category}</strong>
        </div>
      )}

      {error && (
        <p className="ai-error" role="alert">
          {error}
        </p>
      )}

    </div>
  )
}
