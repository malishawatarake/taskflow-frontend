
import { useState, useEffect } from 'react'

function BackendTasks() {
  const [backendTasks, setBackendTasks] = useState([])

  useEffect(() => {
    fetch("http://127.0.0.1:8000/tasks")
      .then(response => {
        if (!response.ok) {
          throw new Error("Failed to fetch tasks")
        }
        return response.json()
      })
      .then(data => setBackendTasks(data))
      .catch(error => console.error(error))
  }, [])

    async function deleteTask(taskId) {
  try {
    const response = await fetch(
      `http://127.0.0.1:8000/tasks/${taskId}`,
      {
        method: "DELETE"
      }
    )

    if (!response.ok) {
      throw new Error("Failed to delete task")
    }

    setBackendTasks(previousTasks =>
      previousTasks.filter(task => task.id !== taskId)
    )

  } catch (error) {
    console.error(error)
    alert("Unable to delete task")
  }
}

  return (
    <section>
      <h2>Saved Tasks from FastAPI</h2>

      <ul>
        {backendTasks.map(task => (
  <li key={task.id}>
    {task.title}
    <button onClick={() => deleteTask(task.id)}>
      Delete
    </button>
  </li>
     ))}
      </ul>
    </section>
  )
}

export default BackendTasks
