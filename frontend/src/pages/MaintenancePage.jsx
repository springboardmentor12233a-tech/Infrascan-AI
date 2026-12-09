import React, { useState, useEffect, useCallback } from 'react';
import { Wrench, Plus } from 'lucide-react';
import { api } from '../services/api';

export default function MaintenancePage() {
  const [tasks, setTasks] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTask, setNewTask] = useState({
    asset_id: 1,
    priority: 'High Priority',
    title: '',
    description: '',
    status: 'OPEN'
  });

  const loadTasks = useCallback(async () => {
    try {
      const priority = priorityFilter === 'ALL' ? null : priorityFilter;
      const data = await api.getTasks(null, priority);
      setTasks(data);
    } catch (err) {
      console.warn('Failed to load tasks', err);
    }
  }, [priorityFilter]);

  useEffect(() => {
    let cancelled = false;
    const priority = priorityFilter === 'ALL' ? null : priorityFilter;
    api.getTasks(null, priority)
      .then((data) => {
        if (!cancelled) setTasks(data);
      })
      .catch((err) => console.warn('Failed to load tasks', err));
    return () => {
      cancelled = true;
    };
  }, [priorityFilter]);

  async function handleToggleStatus(task) {
    const nextStatus = task.status === 'OPEN' ? 'IN_PROGRESS' : task.status === 'IN_PROGRESS' ? 'RESOLVED' : 'OPEN';
    try {
      await api.updateTask(task.id, { status: nextStatus });
      loadTasks();
    } catch (err) {
      alert(`Failed to update task: ${err.message}`);
    }
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    try {
      await api.createTask(newTask);
      setShowAddModal(false);
      setNewTask({
        asset_id: 1,
        priority: 'High Priority',
        title: '',
        description: '',
        status: 'OPEN'
      });
      loadTasks();
    } catch (err) {
      alert(`Failed to create task: ${err.message}`);
    }
  }

  const priorities = ['ALL', 'Urgent Engineering Review', 'High Priority', 'Medium Priority', 'Low Priority', 'Routine Monitoring'];

  return (
    <div className="page-wrapper">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Maintenance Prioritization & Work Orders</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Risk-weighted remediation tasks generated from AI crack severity assessments and engineer reviews.
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          <Plus size={18} />
          Create Remediation Task
        </button>
      </div>

      {/* Priority Filter */}
      <div className="viewer-tabs" style={{ marginBottom: '1.5rem' }}>
        {priorities.map((p) => (
          <button
            key={p}
            className={`viewer-tab-btn ${priorityFilter === p ? 'active' : ''}`}
            onClick={() => setPriorityFilter(p)}
          >
            {p === 'ALL' ? 'All Tasks' : p}
          </button>
        ))}
      </div>

      {/* Task List Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {tasks.length > 0 ? (
          tasks.map((task) => (
            <div key={task.id} className="card" style={{ padding: '1.25rem 1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem' }}>
                    <span className={`badge ${
                      task.priority.includes('Urgent') ? 'badge-critical' :
                      task.priority.includes('High') ? 'badge-high' : 'badge-medium'
                    }`}>
                      {task.priority}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      Asset #{task.asset_id} | Created: {task.created_at ? new Date(task.created_at).toLocaleDateString() : 'Today'}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {task.title}
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '850px' }}>
                    {task.description || 'Routine structural monitoring and surface sealing.'}
                  </p>
                </div>

                {/* Status Toggle Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status</span>
                    <div>
                      <strong style={{
                        fontSize: '0.85rem',
                        color: task.status === 'RESOLVED' ? 'var(--accent-emerald)' :
                               task.status === 'IN_PROGRESS' ? 'var(--accent-cyan)' : 'var(--accent-amber)'
                      }}>
                        {task.status}
                      </strong>
                    </div>
                  </div>

                  <button 
                    className="btn btn-secondary" 
                    style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                    onClick={() => handleToggleStatus(task)}
                  >
                    {task.status === 'RESOLVED' ? 'Reopen' : 'Update Status'}
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <Wrench size={48} strokeWidth={1.2} style={{ marginBottom: '1rem', opacity: 0.5 }} />
            <p>No maintenance tasks found matching selected filter.</p>
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      {showAddModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ maxWidth: '520px', width: '90%', padding: '2rem' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: 'var(--text-main)' }}>
              Create Remediation Work Order
            </h3>

            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label className="form-label">Task Title</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  placeholder="e.g. Seal Transverse Crack on Pier 4" 
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Priority Level</label>
                <select 
                  className="form-control"
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                >
                  <option value="Urgent Engineering Review">Urgent Engineering Review (Critical Risk)</option>
                  <option value="High Priority">High Priority (Active Cracking)</option>
                  <option value="Medium Priority">Medium Priority (Scheduled Remediation)</option>
                  <option value="Low Priority">Low Priority (Cosmetic)</option>
                  <option value="Routine Monitoring">Routine Monitoring (Observation)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Engineering Instructions / Description</label>
                <textarea 
                  className="form-control" 
                  rows="4" 
                  required
                  placeholder="Describe necessary engineering intervention, gauges to install, or surface sealing required..."
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Issue Work Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
