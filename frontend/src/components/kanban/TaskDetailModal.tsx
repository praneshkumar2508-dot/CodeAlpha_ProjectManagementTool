import React, { useState, useEffect } from 'react';
import {
  Send,
  Trash2,
  Link as LinkIcon,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  FileText,
  MessageSquare,
} from 'lucide-react';
import { Task, ProjectMember, TaskComment } from '../../types';
import { Modal } from '../common/Modal';
import { taskService } from '../../services/tasks';
import { memoryService } from '../../services/memory';
import { useAuth } from '../../context/AuthContext';

interface TaskDetailModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onTaskUpdated: () => void;
  projectMembers: ProjectMember[];
  allTasks: Task[];
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  isOpen,
  onClose,
  onTaskUpdated,
  projectMembers,
  allTasks,
}) => {
  if (!task) return null;

  const { user } = useAuth();
  const [comments, setComments] = useState<TaskComment[]>(task.comments || []);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Editable task state
  const [status, setStatus] = useState(task.status);
  const [priority, setPriority] = useState(task.priority);
  const [assigneeId, setAssigneeId] = useState<number | undefined>(task.assignee_id);
  const [evidenceNotes, setEvidenceNotes] = useState(task.evidence_notes || '');
  const [evidenceLink, setEvidenceLink] = useState(task.evidence_link || '');
  const [isSaving, setIsSaving] = useState(false);

  // Dependency state
  const [selectedPrereqId, setSelectedPrereqId] = useState<string>('');
  const [depError, setDepError] = useState<string | null>(null);

  // Handover state
  const [showHandover, setShowHandover] = useState(false);
  const [handoverToUser, setHandoverToUser] = useState<string>('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverSuccess, setHandoverSuccess] = useState<string | null>(null);

  useEffect(() => {
    setStatus(task.status);
    setPriority(task.priority);
    setAssigneeId(task.assignee_id);
    setEvidenceNotes(task.evidence_notes || '');
    setEvidenceLink(task.evidence_link || '');
    loadComments();
  }, [task]);

  const loadComments = async () => {
    try {
      const data = await taskService.getComments(task.id);
      setComments(data);
    } catch (err) {
      console.error('Failed to load comments:', err);
    }
  };

  const handleUpdateTask = async () => {
    setIsSaving(true);
    try {
      await taskService.updateTask(task.id, {
        status,
        priority,
        assignee_id: assigneeId || null,
        evidence_notes: evidenceNotes,
        evidence_link: evidenceLink,
      });
      onTaskUpdated();
    } catch (err) {
      console.error('Failed to update task:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      await taskService.addComment(task.id, newComment.trim());
      setNewComment('');
      loadComments();
      onTaskUpdated();
    } catch (err) {
      console.error('Failed to add comment:', err);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      await taskService.deleteComment(commentId);
      loadComments();
      onTaskUpdated();
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  };

  const handleAddDependency = async () => {
    if (!selectedPrereqId) return;
    setDepError(null);
    try {
      await taskService.addDependency(task.id, parseInt(selectedPrereqId));
      setSelectedPrereqId('');
      onTaskUpdated();
    } catch (err: any) {
      setDepError(err.response?.data?.detail || 'Failed to add dependency');
    }
  };

  const handleDeleteDependency = async (depId: number) => {
    try {
      await taskService.deleteDependency(depId);
      onTaskUpdated();
    } catch (err) {
      console.error('Failed to delete dependency:', err);
    }
  };

  const handleInitiateHandover = async () => {
    if (!handoverToUser) return;
    try {
      await memoryService.createHandover(task.id, parseInt(handoverToUser), handoverNotes);
      setHandoverSuccess('One-click task handover generated and transferred successfully!');
      setTimeout(() => {
        setShowHandover(false);
        setHandoverSuccess(null);
        onTaskUpdated();
      }, 2000);
    } catch (err) {
      console.error('Handover failed:', err);
    }
  };

  const candidatePrereqs = allTasks.filter((t) => t.id !== task.id);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={task.title} maxWidth="2xl">
      <div className="space-y-5 font-inter text-zinc-900">
        {/* Top Control Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-zinc-50 p-3 rounded-lg border border-zinc-200">
          {/* Status */}
          <div>
            <label className="text-[10px] font-semibold text-zinc-500 uppercase block mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full text-xs font-medium bg-white text-zinc-900 border border-zinc-200 rounded-md p-1.5 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="COMPLETED">Completed</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </div>

          {/* Priority */}
          <div>
            <label className="text-[10px] font-semibold text-zinc-500 uppercase block mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full text-xs font-medium bg-white text-zinc-900 border border-zinc-200 rounded-md p-1.5 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          {/* Assignee */}
          <div>
            <label className="text-[10px] font-semibold text-zinc-500 uppercase block mb-1">Assignee</label>
            <select
              value={assigneeId || ''}
              onChange={(e) => setAssigneeId(e.target.value ? parseInt(e.target.value) : undefined)}
              className="w-full text-xs font-medium bg-white text-zinc-900 border border-zinc-200 rounded-md p-1.5 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="">Unassigned</option>
              {projectMembers.map((m) => (
                <option key={m.user?.id || m.user_id} value={m.user?.id || m.user_id}>
                  {m.user?.full_name || `Member #${m.user_id}`}
                </option>
              ))}
            </select>
          </div>

          {/* Save Action */}
          <div className="flex items-end">
            <button
              onClick={handleUpdateTask}
              disabled={isSaving}
              className="w-full text-xs font-medium bg-zinc-900 hover:bg-black text-white rounded-md py-2 transition-colors shadow-sm disabled:opacity-50"
            >
              {isSaving ? 'Updating...' : 'Update Task'}
            </button>
          </div>
        </div>

        {/* Task Description */}
        <div>
          <h5 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-zinc-500" />
            Requirement Specifications
          </h5>
          <p className="text-xs text-zinc-700 bg-zinc-50 p-3 rounded-lg border border-zinc-200 whitespace-pre-wrap leading-relaxed">
            {task.description || 'No detailed specifications provided for this deliverable.'}
          </p>
        </div>

        {/* Task Handover Innovation Action */}
        <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center">
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#0070F3]" />
              </div>
              <div>
                <h5 className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <span>One-Click Task Handover</span>
                  <span className="text-[10px] font-medium bg-blue-50 text-[#0070F3] px-1.5 py-0.2 rounded border border-blue-200">
                    AI Vault
                  </span>
                </h5>
                <p className="text-xs text-zinc-500">
                  Transfer task responsibility with an automated synthesis summary of all comments and evidence.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowHandover(!showHandover)}
              className="text-xs font-medium bg-white border border-zinc-200 text-zinc-700 px-3 py-1.5 rounded-md hover:bg-zinc-50 transition-colors shadow-sm"
            >
              {showHandover ? 'Cancel' : 'Initiate Handover'}
            </button>
          </div>

          {showHandover && (
            <div className="mt-3 pt-3 border-t border-zinc-200 space-y-3">
              {handoverSuccess && (
                <div className="p-2.5 rounded-md bg-emerald-50 text-emerald-800 text-xs font-medium border border-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{handoverSuccess}</span>
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Handover Recipient</label>
                <select
                  value={handoverToUser}
                  onChange={(e) => setHandoverToUser(e.target.value)}
                  className="w-full text-xs bg-white border border-zinc-200 rounded-md p-2 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
                >
                  <option value="">Select team member...</option>
                  {projectMembers
                    .filter((m) => (m.user?.id || m.user_id) !== user?.id)
                    .map((m) => (
                      <option key={m.user?.id || m.user_id} value={m.user?.id || m.user_id}>
                        {m.user?.full_name || `Member #${m.user_id}`} ({m.project_role})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-700 block mb-1">Immediate Blockers & Context</label>
                <textarea
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder="State any active hurdles or next required action items..."
                  rows={2}
                  className="w-full text-xs bg-white border border-zinc-200 rounded-md p-2 text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
                />
              </div>
              <button
                onClick={handleInitiateHandover}
                disabled={!handoverToUser}
                className="text-xs font-medium bg-zinc-900 hover:bg-black text-white px-3.5 py-2 rounded-md transition-colors shadow-sm disabled:opacity-50"
              >
                Confirm & Synthesize Handover
              </button>
            </div>
          )}
        </div>

        {/* Task Dependencies Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-zinc-500" />
              Task Dependencies (DAG)
            </h5>
            <span className="text-[10px] text-zinc-400">Enforces execution order</span>
          </div>

          {depError && (
            <div className="p-2.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{depError}</span>
            </div>
          )}

          {/* Add Dependency Input */}
          <div className="flex gap-2">
            <select
              value={selectedPrereqId}
              onChange={(e) => setSelectedPrereqId(e.target.value)}
              className="flex-1 text-xs bg-white border border-zinc-200 rounded-md p-2 text-zinc-800 focus:outline-none focus:border-[#0070F3]"
            >
              <option value="">Select prerequisite task...</option>
              {candidatePrereqs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.status})
                </option>
              ))}
            </select>
            <button
              onClick={handleAddDependency}
              disabled={!selectedPrereqId}
              className="text-xs font-medium bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-200 px-3 py-1.5 rounded-md transition-colors shadow-sm disabled:opacity-50"
            >
              Add Dependency
            </button>
          </div>

          {/* Existing Dependencies List */}
          {task.dependencies && task.dependencies.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] text-zinc-400">Prerequisite tasks:</p>
              {task.dependencies.map((d) => {
                const prereq = allTasks.find((t) => t.id === d.depends_on_task_id);
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between p-2 rounded-md bg-zinc-50 border border-zinc-200 text-xs"
                  >
                    <span className="font-medium text-zinc-800">
                      {prereq?.title || `Task #${d.depends_on_task_id}`} ({prereq?.status || 'Unknown'})
                    </span>
                    <button
                      onClick={() => handleDeleteDependency(d.id)}
                      className="text-zinc-400 hover:text-red-600 p-0.5 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Evidence & Verification Section */}
        <div className="space-y-2 pt-2 border-t border-zinc-100">
          <h5 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-zinc-500" />
            Milestone Verification & Proof-of-Work
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-medium text-zinc-500 block mb-1">Evidence Notes</label>
              <input
                type="text"
                value={evidenceNotes}
                onChange={(e) => setEvidenceNotes(e.target.value)}
                placeholder="e.g. PR #42 merged, unit tests passing"
                className="w-full text-xs bg-white border border-zinc-200 rounded-md p-2 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium text-zinc-500 block mb-1">Artifact / Repo URL</label>
              <input
                type="text"
                value={evidenceLink}
                onChange={(e) => setEvidenceLink(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full text-xs bg-white border border-zinc-200 rounded-md p-2 text-[#0070F3] placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>
        </div>

        {/* Real-time Task Comments & Communication */}
        <div className="space-y-3 pt-3 border-t border-zinc-100">
          <h5 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-zinc-500" />
            Discussion ({comments.length})
          </h5>

          {/* Comment history list */}
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {comments.length === 0 ? (
              <p className="text-xs text-zinc-400 italic">No comments yet. Start the discussion below.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-zinc-900">
                      {c.author?.full_name || 'Team Member'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-zinc-400">
                        {new Date(c.created_at).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {c.user_id === user?.id && (
                        <button
                          onClick={() => handleDeleteComment(c.id)}
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-zinc-700 whitespace-pre-wrap">{c.content}</p>
                </div>
              ))
            )}
          </div>

          {/* Add comment input form */}
          <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment or status update..."
              className="flex-1 text-xs bg-white border border-zinc-200 rounded-md px-3 py-2 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0070F3]"
            />
            <button
              type="submit"
              disabled={isSubmittingComment || !newComment.trim()}
              className="bg-zinc-900 hover:bg-black text-white p-2 rounded-md transition-colors shadow-sm disabled:opacity-50"
              aria-label="Send comment"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </Modal>
  );
};
