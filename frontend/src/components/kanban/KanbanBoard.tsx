import React, { useState } from 'react';
import { DragDropContext, Droppable, DropResult } from '@hello-pangea/dnd';
import { Plus, Search } from 'lucide-react';
import { Task, TaskStatus, ProjectMember } from '../../types';
import { TaskCard } from './TaskCard';
import { TaskDetailModal } from './TaskDetailModal';
import { Modal } from '../common/Modal';
import { taskService } from '../../services/tasks';

interface KanbanBoardProps {
  tasks: Task[];
  projectId: number;
  projectMembers: ProjectMember[];
  onTasksChanged: () => void;
}

const COLUMNS: { id: TaskStatus; title: string; topBorder: string; badgeColor: string }[] = [
  { id: 'TODO', title: 'To Do', topBorder: 'border-zinc-300', badgeColor: 'bg-zinc-200 text-zinc-700' },
  { id: 'IN_PROGRESS', title: 'In Progress', topBorder: 'border-[#0070F3]', badgeColor: 'bg-blue-100 text-[#0070F3]' },
  { id: 'IN_REVIEW', title: 'In Review', topBorder: 'border-purple-500', badgeColor: 'bg-purple-100 text-purple-700' },
  { id: 'COMPLETED', title: 'Completed', topBorder: 'border-emerald-500', badgeColor: 'bg-emerald-100 text-emerald-700' },
  { id: 'BLOCKED', title: 'Blocked', topBorder: 'border-red-500', badgeColor: 'bg-red-100 text-red-700' },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tasks,
  projectId,
  projectMembers,
  onTasksChanged,
}) => {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');

  // Create task form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newStatus, setNewStatus] = useState<TaskStatus>('TODO');
  const [newPriority, setNewPriority] = useState('MEDIUM');
  const [newAssigneeId, setNewAssigneeId] = useState<string>('');
  const [newEstimatedHours, setNewEstimatedHours] = useState('4.0');
  const [isCreating, setIsCreating] = useState(false);

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (priorityFilter && t.priority !== priorityFilter) return false;
    if (assigneeFilter && String(t.assignee_id) !== assigneeFilter) return false;
    return true;
  });

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const taskId = parseInt(draggableId);
    const newStatus = destination.droppableId as TaskStatus;
    const newOrderIndex = destination.index;

    // Optimistically update and persist to database
    try {
      await taskService.moveTask(taskId, newStatus, newOrderIndex);
      onTasksChanged();
    } catch (err) {
      console.error('Failed to move task:', err);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsCreating(true);
    try {
      await taskService.createTask({
        project_id: projectId,
        title: newTitle.trim(),
        description: newDescription.trim(),
        status: newStatus,
        priority: newPriority,
        assignee_id: newAssigneeId ? parseInt(newAssigneeId) : null,
        estimated_hours: parseFloat(newEstimatedHours) || 4.0,
      });

      setNewTitle('');
      setNewDescription('');
      setNewStatus('TODO');
      setNewPriority('MEDIUM');
      setNewAssigneeId('');
      setIsCreateModalOpen(false);
      onTasksChanged();
    } catch (err) {
      console.error('Failed to create task:', err);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-4 font-inter text-zinc-900">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-zinc-200/80 shadow-sm">
        <div className="flex flex-1 items-center gap-2 max-w-md bg-zinc-50 px-3 py-1.5 rounded-lg border border-zinc-200">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title..."
            className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Priority filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-zinc-700 focus:outline-none"
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          {/* Assignee filter */}
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-zinc-700 focus:outline-none"
          >
            <option value="">All Assignees</option>
            {projectMembers.map((m) => (
              <option key={m.user?.id || m.user_id} value={String(m.user?.id || m.user_id)}>
                {m.user?.full_name || `Member #${m.user_id}`}
              </option>
            ))}
          </select>

          {/* New Task button */}
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5 text-xs font-medium bg-zinc-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg transition-colors shadow-sm active:scale-[0.99]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Visual Kanban Columns with Drag and Drop */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3.5 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks
              .filter((t) => t.status === col.id)
              .sort((a, b) => a.order_index - b.order_index);

            return (
              <div
                key={col.id}
                className="bg-zinc-100/70 rounded-xl p-3 border border-zinc-200/80 flex flex-col min-h-[550px]"
              >
                {/* Column Header */}
                <div className={`flex items-center justify-between pb-2.5 mb-2 border-b-2 ${col.topBorder}`}>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-zinc-800">
                      {col.title}
                    </h3>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full ${col.badgeColor}`}>
                      {colTasks.length}
                    </span>
                  </div>
                </div>

                {/* Droppable Area */}
                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 rounded-lg transition-colors ${
                        snapshot.isDraggingOver ? 'bg-blue-50/50 ring-1 ring-[#0070F3]/30' : ''
                      }`}
                    >
                      {colTasks.map((task, index) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          index={index}
                          onClick={() => setSelectedTask(task)}
                        />
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      {/* Task Detail & Handover Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          onTaskUpdated={() => {
            onTasksChanged();
            setSelectedTask(null);
          }}
          projectMembers={projectMembers}
          allTasks={tasks}
        />
      )}

      {/* Create Task Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Task"
        description="Add a task card to this project board."
      >
        <form onSubmit={handleCreateTask} className="space-y-4 font-inter">
          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Implement user authentication endpoints"
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3] focus:ring-2 focus:ring-[#0070F3]/10 transition-colors"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 block mb-1">Description</label>
            <textarea
              rows={3}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Provide implementation specifications or acceptance criteria..."
              className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3] focus:ring-2 focus:ring-[#0070F3]/10 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Initial Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="COMPLETED">Completed</option>
                <option value="BLOCKED">Blocked</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Assignee</label>
              <select
                value={newAssigneeId}
                onChange={(e) => setNewAssigneeId(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
              >
                <option value="">Unassigned</option>
                {projectMembers.map((m) => (
                  <option key={m.user?.id || m.user_id} value={m.user?.id || m.user_id}>
                    {m.user?.full_name || `Member #${m.user_id}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-700 block mb-1">Estimated Hours</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={newEstimatedHours}
                onChange={(e) => setNewEstimatedHours(e.target.value)}
                className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="text-xs px-3.5 py-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="text-xs font-medium bg-zinc-900 hover:bg-black text-white px-4 py-2 rounded-lg transition-colors shadow-sm disabled:opacity-50"
            >
              {isCreating ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default KanbanBoard;
