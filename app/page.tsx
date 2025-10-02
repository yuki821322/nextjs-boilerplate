'use client'
import { Todo } from '@/app/generated/prisma'
import { useEffect, useState } from 'react'
import Navbar from './components/navbar'
import LandingPage from './components/landing-page'


export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [inputValue, setInputValue] = useState<string | null>(null)
  const [todos, setTodos] = useState<Todo[]>([])

  useEffect(() => {
    // Check authentication status
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/auth/profile')
        if (response.ok) {
          const userData = await response.json()
          setUser(userData)
          
          // Fetch todos if user is authenticated
          const todoResponse = await fetch('/api/todo')
          if (todoResponse.ok) {
            const todosData = await todoResponse.json()
            setTodos(todosData)
          }
        }
      } catch (error) {
        console.log('Not authenticated')
      } finally {
        setIsLoading(false)
      }
    }

    checkAuth()
  }, [])
  
  if (isLoading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (!user) {
    return <LandingPage />
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50">
      <Navbar />
      <div className='container mx-auto p-6'>
        <h1 className='text-4xl font-bold mb-6 text-center text-purple-600 drop-shadow-sm'>
          ✨ Your Todos
        </h1>
        <p className='mb-8 text-center text-purple-500 text-lg'>
          Welcome, {user.name || user.email}! 🌸
        </p>
        
        <div className="max-w-2xl mx-auto space-y-3">
          {todos.map((todo) => (
            <div
              key={todo.id}
              className='flex items-center justify-between bg-white/70 backdrop-blur-sm border border-pink-200 p-4 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.01]'
            >
              <div className='flex items-center'>
                <input
                  type='checkbox'
                  checked={todo.completed}
                  onChange={async () => {
                    const response = await fetch(
                      `/api/todo/${todo.id}`,
                      {
                        method: 'PATCH',
                        headers: {
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({ completed: !todo.completed }),
                      }
                    )
                    if (response.ok) {
                      const updateTodo = await response.json()
                      setTodos(
                        todos.map((todo) => {
                          if (todo.id === updateTodo.id) {
                            return updateTodo
                          } else {
                            return todo
                          }
                        })
                      )
                    }
                  }}
                  className='mr-4 w-5 h-5 text-purple-600 bg-purple-50 border-2 border-purple-300 rounded focus:ring-2 focus:ring-purple-500 focus:ring-offset-2'
                />
                <p className={`text-purple-800 text-lg ${todo.completed ? 'line-through opacity-60' : ''}`}>
                  {todo.title}
                </p>
              </div>
            </div>
          ))}
        </div>
        
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!inputValue) {
              alert('Please enter a todo item')
              return
            }
            const response = await fetch('/api/todo', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ title: inputValue }),
            })
            
            if (response.ok) {
              const newTodo = await response.json()
              setTodos([...todos, newTodo])
              setInputValue('')
            }
          }}
          className='flex items-center justify-center mt-8 max-w-lg mx-auto'
        >
          <input
            type='text'
            className='flex-1 border-2 border-pink-200 px-4 py-3 mr-3 rounded-xl text-purple-800 bg-white/80 backdrop-blur-sm placeholder-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent shadow-sm'
            value={inputValue || ''}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder='✍️ Add a new todo...'
          />
          <button
            type='submit'
            className='bg-gradient-to-r from-pink-400 to-purple-500 hover:from-pink-500 hover:to-purple-600 text-white px-6 py-3 rounded-xl font-medium shadow-md hover:shadow-lg transition-all duration-200 transform hover:scale-105'
          >
            ✨ Add
          </button>
        </form>
      </div>
    </div>
  )
}
