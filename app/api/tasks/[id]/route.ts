import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { updateTaskSchema } from "@/lib/validations";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId < 1) {
    return NextResponse.json({ error: "Invalid task id" }, { status: 400 });
  }

  const result = await prisma.task.deleteMany({
    where: { id: taskId, userId: session.userId },
  });

  if (result.count === 0) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId < 1) {
    return NextResponse.json({ error: "Invalid task id" }, { status: 400 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateTaskSchema.safeParse(json);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Validation failed";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const data = parsed.data;
  const updated = await prisma.task.updateMany({
    where: { id: taskId, userId: session.userId },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.completed !== undefined ? { completed: data.completed } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.dueDate !== undefined
        ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
        : {}),
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const task = await prisma.task.findFirst({
    where: { id: taskId, userId: session.userId },
  });

  return NextResponse.json({ task });
}
