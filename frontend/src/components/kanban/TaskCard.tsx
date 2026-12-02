import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { Clock, MessageSquare, Link as LinkIcon, AlertCircle } from 'lucide-react';
import { Task } from '../../types';
import { PriorityBadge } from '../common/Badge';

interface TaskCardProps {
  task: Task;
  index: number;
  onClick: () => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, index, onClick }) => {
  let parsedLabels: string[] = [];
  try {
    parsedLabels = JSON.parse(task.labels || '[]');
  } catch (e) {
    parsedLabels = [];
  }

  const isOverdue =
    task.due_date &&
    new Date(task.due_date) < new Date() &&
    task.status !== 'COMPLETED';

  return (
    <Draggable draggableId={String(task.id)} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={onClick}
          className={`bg-white rounded-lg p-3.5 mb-2.5 border transition-all cursor-pointer group select-none font-inter ${
            snapshot.isDragging
              ? 'shadow-lg border-zinc-400 ring-2 ring-[#0070F3]/30 scale-[1.02]'
              : 'border-zinc-200/80 hover:border-zinc-300 shadow-sm hover:shadow'
          }`}
        >
          {/* Header tags and priority */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <PriorityBadge priority={task.priority} />
            {task.status === 'BLOCKED' && (
              <span className="flex items-center gap-1 text-[10px] font-medium text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                <AlertCircle className="w-3 h-3 text-red-500" />
                Blocked
              </span>
            )}
          </div>

          {/* Title */}
          <h4 className="text-xs font-semibold text-zinc-900 line-clamp-2 group-hover:text-[#0070F3] transition-colors leading-snug">
            {task.title}
          </h4>

          {/* Labels */}
          {parsedLabels.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {parsedLabels.slice(0, 3).map((l, i) => (
                <span
                  key={i}
                  className="text-[10px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200 px-1.5 py-0.2 rounded"
                >
                  #{l}
                </span>
              ))}
            </div>
          )}

          {/* Footer Metadata */}
          <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-zinc-100 text-[11px] text-zinc-500">
            {/* Due date */}
            <div
              className={`flex items-center gap-1 text-[10px] ${
                isOverdue ? 'text-red-600 font-medium' : 'text-zinc-500'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {task.due_date
                  ? new Date(task.due_date).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'No deadline'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Dependencies badge */}
              {task.dependencies && task.dependencies.length > 0 && (
                <div className="flex items-center gap-0.5 text-zinc-500 text-[10px]" title="Dependencies">
                  <LinkIcon className="w-3 h-3 text-zinc-400" />
                  <span>{task.dependencies.length}</span>
                </div>
              )}

              {/* Comment count */}
              {task.comments && task.comments.length > 0 && (
                <div className="flex items-center gap-1 text-zinc-500 text-[10px]" title="Discussion">
                  <MessageSquare className="w-3 h-3 text-zinc-400" />
                  <span>{task.comments.length}</span>
                </div>
              )}

              {/* Assignee Avatar */}
              {task.assignee ? (
                <img
                  src={
                    task.assignee.avatar_url ||
                    `https://api.dicebear.com/7.x/initials/svg?seed=${task.assignee.full_name}`
                  }
                  alt={task.assignee.full_name}
                  title={task.assignee.full_name}
                  className="w-5 h-5 rounded-full border border-zinc-200 object-cover"
                />
              ) : (
                <div className="w-5 h-5 rounded-full border border-dashed border-zinc-300 flex items-center justify-center text-[9px] text-zinc-400">
                  ?
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
};
