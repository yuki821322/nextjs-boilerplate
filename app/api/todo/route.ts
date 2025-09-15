import { Todo, PrismaClient } from "@/app/generated/prisma"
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

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromHeaders(request);
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get todos for the authenticated user
    const todos: Todo[] = await prisma.todo.findMany({
      where: {
        userId: user.sub
      },
      orderBy: {
        createdAt: 'desc'
      }
    })
    
    return Response.json(todos)
  } catch (error) {
    console.error('Error fetching todos:', error)
    return Response.json({ error: 'Failed to fetch todos' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = getUserFromHeaders(request);
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { title }: { title: string } = await request.json()
    
    if (!title || title.trim() === '') {
      return Response.json({ error: 'Title is required' }, { status: 400 })
    }

    // Create todo for the authenticated user
    const response = await prisma.todo.create({
      data: {
        title: title.trim(),
        userId: user.sub
      },
    })
    
    return Response.json(response)
  } catch (error) {
    console.error('Error creating todo:', error)
    return Response.json({ error: 'Failed to create todo' }, { status: 500 })
  }
}
