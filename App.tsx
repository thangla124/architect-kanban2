import { useEffect, useState, useCallback, useMemo, type FormEvent } from 'react';
import { 
  DragDropContext, 
  Droppable, 
  Draggable, 
  type DropResult 
} from '@hello-pangea/dnd';
import { 
  Plus, 
  Trash2, 
  MoreHorizontal, 
  X, 
  AlertCircle,
  Layout,
  Search,
  Filter,
  LogOut,
  LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  type User 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { cn } from './utils';
import { 
  type Task, 
  type Status, 
  type Priority, 
  COLUMNS 
} from './types';

const DraggableComponent = Draggable as any;

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsLoading(false);
        setTasks([]);
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore Listener
  useEffect(() => {
    if (!user) return;

    setIsLoading(true);
    const q = query(
      collection(db, 'tasks'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const taskData: Task[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        taskData.push({
          ...data,
          id: doc.id,
          createdAt: data.createdAt?.toDate()?.toISOString() || new Date().toISOString()
        } as any as Task);
      });
      setTasks(taskData);
      setIsLoading(false);
    }, (err) => {
      console.error('Firestore Error:', err);
      setError('Failed to sync with database. Please check your permissions.');
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    setError(null);
    console.log('Starting Google Login...');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      console.log('Login success:', result.user.email);
    } catch (err: any) {
      console.error('Detailed Login Error:', err);
      if (err.code === 'auth/popup-blocked') {
        setError('Trình duyệt đã chặn cửa sổ đăng nhập. Bạn hãy cho phép Popup cho trang web này nhé!');
      } else if (err.code === 'auth/unauthorized-domain') {
        setError('Địa chỉ web này chưa được cấp quyền đăng nhập. Bạn cần thêm nó vào Authorized Domains trong Firebase Console.');
      } else {
        setError(`Lỗi đăng nhập (${err.code}): ${err.message}`);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err: any) {
      console.error('Logout Error:', err);
    }
  };

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           task.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
      return matchesSearch && matchesPriority;
    });
  }, [tasks, searchQuery, priorityFilter]);

  // Handle Drag and Drop
  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination || !user) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const newStatus = destination.droppableId as Status;
    
    // Optimistic update
    const updatedTasks = tasks.map(task => 
      task.id === draggableId ? { ...task, status: newStatus } : task
    );
    setTasks(updatedTasks);

    try {
      const taskRef = doc(db, 'tasks', draggableId);
      await updateDoc(taskRef, { status: newStatus });
    } catch (err) {
      console.error('Error updating task status:', err);
      setError('Failed to update task status.');
    }
  };

  // Delete Task
  const deleteTask = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'tasks', id));
    } catch (err) {
      console.error('Error deleting task:', err);
      setError('Failed to delete task.');
    }
  };

  // Save Task (Add or Edit)
  const saveTask = async (taskData: Partial<Task>) => {
    if (!user) return;
    try {
      if (editingTask) {
        const taskRef = doc(db, 'tasks', editingTask.id);
        await updateDoc(taskRef, {
          ...taskData
        });
      } else {
        await addDoc(collection(db, 'tasks'), {
          ...taskData,
          status: taskData.status || 'todo',
          userId: user.uid,
          createdAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
      setEditingTask(null);
    } catch (err: any) {
      console.error('Error saving task:', err);
      setError(err.message);
    }
  };

  const openAddModal = (status: Status = 'todo') => {
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  if (!user && !isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-surface-container p-12 rounded-3xl shadow-2xl border border-white/10 backdrop-blur-xl"
        >
          <div className="w-20 h-20 bg-primary rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-lg shadow-primary/20">
            <Layout className="text-white w-10 h-10" />
          </div>
          <h1 className="text-4xl font-display font-extrabold text-white mb-4 tracking-tight">
            Architect Kanban
          </h1>
          <p className="text-white/60 mb-10 font-sans leading-relaxed">
            Welcome to your professional workspace. Please sign in with Google to manage your projects in real-time.
          </p>
          <button 
            onClick={handleLogin}
            className="w-full bg-white text-primary py-4 rounded-full font-display font-bold hover:bg-white/90 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95"
          >
            <LogIn size={20} />
            Sign in with Google
          </button>
        </motion.div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-white font-display">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin" />
          <p className="text-xl font-medium tracking-tight">Initializing Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 md:p-12 min-h-screen">
      {/* Header */}
      <header className="mb-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl">
            <Layout className="text-white w-8 h-8" strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-4xl font-display font-extrabold text-white tracking-tight">
              Project Architect
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-white/60 font-sans text-sm uppercase tracking-[0.2em] font-medium">
                Workspace: {user?.displayName || 'Personal'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Search */}
          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-white transition-colors" size={18} />
            <input 
              type="text"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-white/10 border border-white/10 rounded-full pl-12 pr-6 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-white/20 w-full md:w-64 transition-all"
            />
          </div>

          {/* Priority Filter */}
          <div className="relative group">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18} />
            <select 
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as any)}
              className="bg-white/10 border border-white/10 rounded-full pl-12 pr-6 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20 appearance-none transition-all cursor-pointer"
            >
              <option value="all" className="text-slate-900">All Priorities</option>
              <option value="low" className="text-slate-900">Low</option>
              <option value="medium" className="text-slate-900">Medium</option>
              <option value="high" className="text-slate-900">High</option>
            </select>
          </div>

          <button 
            onClick={() => openAddModal()}
            className="bg-white text-primary px-8 py-3 rounded-full font-display font-bold hover:bg-white/90 transition-all shadow-xl hover:shadow-2xl active:scale-95 flex items-center gap-2"
          >
            <Plus size={20} strokeWidth={1.5} />
            New Task
          </button>

          <button 
            onClick={handleLogout}
            className="p-3 bg-white/10 text-white rounded-full hover:bg-error/20 hover:text-error transition-all border border-white/10"
            title="Logout"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {/* Error Alert */}
      {error && (
        <div className="mb-8 bg-error-container text-error p-4 rounded-md flex items-center gap-3 border border-error/20">
          <AlertCircle size={20} />
          <p className="font-sans text-sm font-bold">
            {error}
          </p>
          <button onClick={() => setError(null)} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Kanban Board */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex flex-col md:flex-row gap-8 items-start overflow-x-auto pb-8">
          {COLUMNS.map((column) => (
            <div 
              key={column.id} 
              className="flex-shrink-0 w-full md:w-[380px] bg-surface-container rounded-xl p-6 flex flex-col min-h-[500px]"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-display font-bold text-slate-800">
                    {column.title}
                  </h2>
                  <span className="bg-slate-200 text-slate-500 text-xs font-bold px-2 py-1 rounded-md">
                    {filteredTasks.filter(t => t.status === column.id).length}
                  </span>
                </div>
              </div>

              <Droppable droppableId={column.id}>
                {(provided: any, snapshot: any) => (
                  <div
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className={cn(
                      "flex-grow space-y-4 transition-colors rounded-lg",
                      snapshot.isDraggingOver && "bg-slate-200/50"
                    )}
                  >
                    {filteredTasks
                      .filter(task => task.status === column.id)
                      .map((task, index) => (
                        <DraggableComponent key={task.id} draggableId={task.id} index={index}>
                          {(provided: any, snapshot: any) => {
                            // Định nghĩa màu sắc theo trạng thái
                            const statusStyles = {
                              todo: "border-l-4 border-red-500 bg-red-50/50",
                              doing: "border-l-4 border-blue-500 bg-blue-50/50",
                              done: "border-l-4 border-amber-500 bg-amber-50/50",
                            };

                            return (
                              <motion.div
                                layout
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                onClick={() => openEditModal(task)}
                                className={cn(
                                  "group p-5 rounded-md transition-all cursor-pointer select-none mb-4",
                                  statusStyles[task.status],
                                  snapshot.isDragging 
                                    ? "shadow-2xl scale-105 rotate-1 bg-white z-50" 
                                    : "hover:shadow-md hover:-translate-y-0.5"
                                )}
                              >
                                <div className="flex justify-between items-start mb-3">
                                  <PriorityChip priority={task.priority} />
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteTask(task.id);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-error transition-all p-1"
                                  >
                                    <Trash2 size={16} strokeWidth={1.5} />
                                  </button>
                                </div>
                                <h3 className="text-lg font-display font-bold text-slate-900 leading-tight mb-2">
                                  {task.title}
                                </h3>
                                <p className="text-slate-600 text-sm font-sans line-clamp-3 leading-relaxed">
                                  {task.description}
                                </p>
                                <div className="mt-4 pt-4 border-t border-black/5 flex items-center justify-between">
                                  <span className="text-[10px] font-sans font-bold text-slate-400 uppercase tracking-widest">
                                    {task.id.slice(0, 8)}
                                  </span>
                                  <div className="flex -space-x-2">
                                    <div className={cn(
                                      "w-6 h-6 rounded-full border-2 border-white",
                                      task.status === 'todo' ? "bg-red-200" : 
                                      task.status === 'doing' ? "bg-blue-200" : "bg-amber-200"
                                    )} />
                                  </div>
                                </div>
                              </motion.div>
                            );
                          }}
                        </DraggableComponent>
                      ))}
                    {provided.placeholder}
                    
                    <button 
                      onClick={() => openAddModal(column.id)}
                      className="w-full py-4 rounded-md border-2 border-dashed border-slate-300 text-slate-400 hover:border-slate-400 hover:text-slate-500 transition-all flex items-center justify-center gap-2 text-sm font-bold mt-2"
                    >
                      <Plus size={18} strokeWidth={2} />
                      Add Task
                    </button>
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {/* Task Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <TaskModal 
            task={editingTask} 
            onClose={() => setIsModalOpen(false)} 
            onSave={saveTask} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function PriorityChip({ priority }: { priority: Priority }) {
  const styles = {
    high: "bg-error-container text-error",
    medium: "bg-slate-100 text-on-secondary-container",
    low: "bg-tertiary-container text-tertiary",
  };

  return (
    <span className={cn(
      "px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider",
      styles[priority]
    )}>
      {priority}
    </span>
  );
}

function TaskModal({ 
  task, 
  onClose, 
  onSave 
}: { 
  task: Task | null; 
  onClose: () => void; 
  onSave: (data: Partial<Task>) => void;
}) {
  useEffect(() => {
    console.log('TaskModal mounted');
  }, []);

  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [priority, setPriority] = useState<Priority>(task?.priority || 'medium');
  const [status, setStatus] = useState<Status>(task?.status || 'todo');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({ title, description, priority, status });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-primary/40 backdrop-blur-xl"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-lg bg-surface-container rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="p-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-display font-extrabold text-slate-900">
              {task ? 'Refine Task' : 'Draft New Task'}
            </h2>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
            >
              <X size={24} strokeWidth={1.5} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                Title
              </label>
              <input 
                autoFocus
                type="text" 
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to be done?"
                className="w-full bg-white border-none rounded-md p-4 text-slate-900 font-display font-medium placeholder:text-slate-300 focus:ring-2 focus:ring-primary transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                Description
              </label>
              <textarea 
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add more details..."
                rows={4}
                className="w-full bg-white border-none rounded-md p-4 text-slate-900 font-sans placeholder:text-slate-300 focus:ring-2 focus:ring-primary transition-all resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                  Priority
                </label>
                <select 
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="w-full bg-white border-none rounded-md p-4 text-slate-900 font-display font-medium focus:ring-2 focus:ring-primary transition-all appearance-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                  Status
                </label>
                <select 
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Status)}
                  className="w-full bg-white border-none rounded-md p-4 text-slate-900 font-display font-medium focus:ring-2 focus:ring-primary transition-all appearance-none"
                >
                  <option value="todo">To Do</option>
                  <option value="doing">In Progress</option>
                  <option value="done">Completed</option>
                </select>
              </div>
            </div>

            <div className="pt-4 flex gap-4">
              <button 
                type="button"
                onClick={onClose}
                className="flex-1 py-4 rounded-full font-display font-bold text-slate-500 hover:bg-slate-200 transition-all"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="flex-1 bg-primary text-white py-4 rounded-full font-display font-bold hover:bg-primary-container transition-all shadow-lg shadow-primary/20"
              >
                {task ? 'Update Architect' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
