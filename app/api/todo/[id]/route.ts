import { PrismaClient } from "@/app/generated/prisma"
import { NextRequest } from "next/server"

const prisma = new PrismaClient()

function getUserFromHeaders(request: NextRequest) {
  const userSub = request.headers.get('X-User-Sub');
  const userEmail = request.headers.get('X-User-Email');
  const encodedUserName = request.headers.get('X-User-Name');
  
  if (!userSub) {
    return null;
  }
  
  return {
    sub: userSub,
    email: userEmail,
    name: encodedUserName ? decodeURIComponent(encodedUserName) : ''
  };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = getUserFromHeaders(request);
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { completed }: { completed: boolean } = await request.json()
    const todoId = parseInt(params.id)

    if (isNaN(todoId)) {
      return Response.json({ error: 'Invalid todo ID' }, { status: 400 })
    }

    // Update todo for the authenticated user
    const response = await prisma.todo.updateMany({
      where: {
        id: todoId,
        userId: user.sub
      },
      data: {
        completed
      },
    })

    if (response.count === 0) {
      return Response.json({ error: 'Todo not found' }, { status: 404 })
    }

    // Get the updated todo
    const updatedTodo = await prisma.todo.findUnique({
      where: {
        id: todoId
      }
    })
    
    return Response.json(updatedTodo)
  } catch (error) {
    console.error('Error updating todo:', error)
    return Response.json({ error: 'Failed to update todo' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = getUserFromHeaders(request);
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const todoId = parseInt(params.id)

    if (isNaN(todoId)) {
      return Response.json({ error: 'Invalid todo ID' }, { status: 400 })
    }

    // Delete todo for the authenticated user
    const response = await prisma.todo.deleteMany({
      where: {
        id: todoId,
        userId: user.sub
      },
    })

    if (response.count === 0) {
      return Response.json({ error: 'Todo not found' }, { status: 404 })
    }
    
    return Response.json({ message: 'Todo deleted successfully' })
  } catch (error) {
    console.error('Error deleting todo:', error)
    return Response.json({ error: 'Failed to delete todo' }, { status: 500 })
  }
}
