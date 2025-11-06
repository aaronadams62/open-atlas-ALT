// Automate Tab Component
// Dedicated view for recurring jobs, scheduled runs, and automation history

import React, { useState, useEffect } from 'react';

export interface AutomationJob {
  id: string;
  name: string;
  description: string;
  prompt: string;
  schedule: 'manual' | 'interval' | 'cron';
  intervalMinutes?: number;
  cronExpression?: string;
  enabled: boolean;
  requiresBrowserTools: boolean;
  createdAt: number;
  lastRun?: number;
  nextRun?: number;
  runCount: number;
  successCount: number;
  failCount: number;
}

export interface JobRun {
  id: string;
  jobId: string;
  startTime: number;
  endTime?: number;
  status: 'running' | 'success' | 'failed';
  result?: string;
  error?: string;
}

export interface AutomateTabProps {
  onRunJob: (job: AutomationJob) => void;
}

export function AutomateTab({ onRunJob }: AutomateTabProps) {
  const [jobs, setJobs] = useState<AutomationJob[]>([]);
  const [jobHistory, setJobHistory] = useState<JobRun[]>([]);
  const [selectedJob, setSelectedJob] = useState<AutomationJob | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newJob, setNewJob] = useState({
    name: '',
    description: '',
    prompt: '',
    schedule: 'manual' as const,
    intervalMinutes: 60,
    requiresBrowserTools: false
  });

  // Load jobs from storage
  useEffect(() => {
    loadJobs();
    loadJobHistory();
  }, []);

  const loadJobs = async () => {
    try {
      const result = await chrome.storage.local.get(['automationJobs']);
      setJobs(result.automationJobs || []);
    } catch (e) {
      console.error('[Automate] Error loading jobs:', e);
    }
  };

  const loadJobHistory = async () => {
    try {
      const result = await chrome.storage.local.get(['jobHistory']);
      const history = result.jobHistory || [];
      // Only keep last 100 runs
      setJobHistory(history.slice(0, 100));
    } catch (e) {
      console.error('[Automate] Error loading history:', e);
    }
  };

  const saveJobs = async (updatedJobs: AutomationJob[]) => {
    try {
      await chrome.storage.local.set({ automationJobs: updatedJobs });
      setJobs(updatedJobs);
    } catch (e) {
      console.error('[Automate] Error saving jobs:', e);
    }
  };

  const handleCreateJob = async () => {
    if (!newJob.name || !newJob.prompt) return;

    const job: AutomationJob = {
      id: `job_${Date.now()}`,
      name: newJob.name,
      description: newJob.description,
      prompt: newJob.prompt,
      schedule: newJob.schedule,
      intervalMinutes: newJob.intervalMinutes,
      enabled: false,
      requiresBrowserTools: newJob.requiresBrowserTools,
      createdAt: Date.now(),
      runCount: 0,
      successCount: 0,
      failCount: 0
    };

    await saveJobs([...jobs, job]);
    setShowCreateForm(false);
    setNewJob({
      name: '',
      description: '',
      prompt: '',
      schedule: 'manual',
      intervalMinutes: 60,
      requiresBrowserTools: false
    });
  };

  const handleToggleJob = async (jobId: string) => {
    const updatedJobs = jobs.map(job => {
      if (job.id === jobId) {
        return { ...job, enabled: !job.enabled };
      }
      return job;
    });
    await saveJobs(updatedJobs);
  };

  const handleDeleteJob = async (jobId: string) => {
    if (confirm('Delete this automation job?')) {
      const updatedJobs = jobs.filter(j => j.id !== jobId);
      await saveJobs(updatedJobs);
      if (selectedJob?.id === jobId) {
        setSelectedJob(null);
      }
    }
  };

  const handleRunJob = (job: AutomationJob) => {
    // Update run count
    const updatedJobs = jobs.map(j => {
      if (j.id === job.id) {
        return { ...j, runCount: j.runCount + 1, lastRun: Date.now() };
      }
      return j;
    });
    saveJobs(updatedJobs);

    // Add to history
    const run: JobRun = {
      id: `run_${Date.now()}`,
      jobId: job.id,
      startTime: Date.now(),
      status: 'running'
    };
    const updatedHistory = [run, ...jobHistory];
    chrome.storage.local.set({ jobHistory: updatedHistory });
    setJobHistory(updatedHistory);

    // Execute job
    onRunJob(job);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: '#121212'
    }}>
      {/* Header */}
      <div style={{
        padding: '20px',
        borderBottom: '1px solid #333',
        background: '#1a1a1a'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', color: '#e0e0e0' }}>
              🤖 Automation Jobs
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#888' }}>
              Schedule recurring tasks and monitor automation history
            </p>
          </div>
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            style={{
              padding: '8px 16px',
              background: '#4a9eff',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '500'
            }}
          >
            {showCreateForm ? 'Cancel' : '+ New Job'}
          </button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Jobs List */}
        <div style={{
          width: '350px',
          borderRight: '1px solid #333',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Create Form */}
          {showCreateForm && (
            <div style={{
              padding: '16px',
              borderBottom: '1px solid #333',
              background: '#1a1a1a'
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="Job name"
                  value={newJob.name}
                  onChange={(e) => setNewJob({ ...newJob, name: e.target.value })}
                  style={{
                    padding: '8px',
                    background: '#252525',
                    color: '#e0e0e0',
                    border: '1px solid #444',
                    borderRadius: '4px',
                    fontSize: '12px'
                  }}
                />
                <textarea
                  placeholder="Prompt/task to execute"
                  value={newJob.prompt}
                  onChange={(e) => setNewJob({ ...newJob, prompt: e.target.value })}
                  rows={3}
                  style={{
                    padding: '8px',
                    background: '#252525',
                    color: '#e0e0e0',
                    border: '1px solid #444',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    resize: 'none'
                  }}
                />
                <select
                  value={newJob.schedule}
                  onChange={(e) => setNewJob({ ...newJob, schedule: e.target.value as any })}
                  style={{
                    padding: '8px',
                    background: '#252525',
                    color: '#e0e0e0',
                    border: '1px solid #444',
                    borderRadius: '4px',
                    fontSize: '12px'
                  }}
                >
                  <option value="manual">Manual only</option>
                  <option value="interval">Run every X minutes</option>
                </select>
                {newJob.schedule === 'interval' && (
                  <input
                    type="number"
                    placeholder="Minutes"
                    value={newJob.intervalMinutes}
                    onChange={(e) => setNewJob({ ...newJob, intervalMinutes: parseInt(e.target.value) || 60 })}
                    min={1}
                    style={{
                      padding: '8px',
                      background: '#252525',
                      color: '#e0e0e0',
                      border: '1px solid #444',
                      borderRadius: '4px',
                      fontSize: '12px'
                    }}
                  />
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#e0e0e0' }}>
                  <input
                    type="checkbox"
                    checked={newJob.requiresBrowserTools}
                    onChange={(e) => setNewJob({ ...newJob, requiresBrowserTools: e.target.checked })}
                  />
                  Requires Browser Tools
                </label>
                <button
                  onClick={handleCreateJob}
                  disabled={!newJob.name || !newJob.prompt}
                  style={{
                    padding: '8px',
                    background: newJob.name && newJob.prompt ? '#4CAF50' : '#333',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: newJob.name && newJob.prompt ? 'pointer' : 'not-allowed',
                    fontSize: '12px',
                    fontWeight: '500'
                  }}
                >
                  Create Job
                </button>
              </div>
            </div>
          )}

          {/* Job Cards */}
          <div style={{ flex: 1, overflow: 'auto' }}>
            {jobs.length === 0 ? (
              <div style={{
                padding: '40px 20px',
                textAlign: 'center',
                color: '#666',
                fontSize: '13px'
              }}>
                No automation jobs yet.
                <br />
                Click "+ New Job" to create one.
              </div>
            ) : (
              jobs.map(job => (
                <div
                  key={job.id}
                  onClick={() => setSelectedJob(job)}
                  style={{
                    padding: '12px',
                    borderBottom: '1px solid #333',
                    background: selectedJob?.id === job.id ? '#252525' : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    if (selectedJob?.id !== job.id) {
                      e.currentTarget.style.background = '#1e1e1e';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedJob?.id !== job.id) {
                      e.currentTarget.style.background = 'transparent';
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '6px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '13px', fontWeight: '500', color: '#e0e0e0', marginBottom: '2px' }}>
                        {job.name}
                      </div>
                      <div style={{ fontSize: '11px', color: '#666' }}>
                        {job.schedule === 'manual' ? 'Manual' : `Every ${job.intervalMinutes}min`}
                      </div>
                    </div>
                    <div style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: job.enabled ? '#4CAF50' : '#666',
                      flexShrink: 0
                    }} />
                  </div>
                  <div style={{ fontSize: '10px', color: '#888' }}>
                    {job.runCount} runs • {job.successCount} success • {job.failCount} failed
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Job Details / History */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px' }}>
          {selectedJob ? (
            <div>
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#e0e0e0' }}>
                  {selectedJob.name}
                </h3>
                {selectedJob.description && (
                  <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#888' }}>
                    {selectedJob.description}
                  </p>
                )}

                {/* Prompt */}
                <div style={{
                  padding: '12px',
                  background: '#1a1a1a',
                  borderRadius: '6px',
                  border: '1px solid #333',
                  marginBottom: '12px'
                }}>
                  <div style={{ fontSize: '11px', color: '#888', marginBottom: '6px' }}>Prompt</div>
                  <pre style={{
                    fontSize: '11px',
                    color: '#e0e0e0',
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'monospace'
                  }}>
                    {selectedJob.prompt}
                  </pre>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
                  <button
                    onClick={() => handleRunJob(selectedJob)}
                    style={{
                      flex: 1,
                      padding: '10px',
                      background: '#4a9eff',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: '500'
                    }}
                  >
                    ▶ Run Now
                  </button>
                  <button
                    onClick={() => handleToggleJob(selectedJob.id)}
                    style={{
                      padding: '10px 16px',
                      background: selectedJob.enabled ? '#FFA726' : '#4CAF50',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '13px'
                    }}
                  >
                    {selectedJob.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    onClick={() => handleDeleteJob(selectedJob.id)}
                    style={{
                      padding: '10px 16px',
                      background: '#F44336',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '13px'
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {/* Run History */}
              <div>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#888' }}>
                  Run History
                </h4>
                {jobHistory.filter(run => run.jobId === selectedJob.id).length === 0 ? (
                  <div style={{ fontSize: '12px', color: '#666', fontStyle: 'italic' }}>
                    No runs yet
                  </div>
                ) : (
                  jobHistory
                    .filter(run => run.jobId === selectedJob.id)
                    .slice(0, 10)
                    .map(run => (
                      <div
                        key={run.id}
                        style={{
                          padding: '10px',
                          background: '#1a1a1a',
                          borderRadius: '4px',
                          border: '1px solid #333',
                          marginBottom: '8px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{
                            fontSize: '11px',
                            color: run.status === 'success' ? '#4CAF50' :
                                   run.status === 'failed' ? '#F44336' : '#FFA726',
                            fontWeight: '500'
                          }}>
                            {run.status === 'success' ? '✓ Success' :
                             run.status === 'failed' ? '✗ Failed' : '⏳ Running'}
                          </span>
                          <span style={{ fontSize: '10px', color: '#666' }}>
                            {new Date(run.startTime).toLocaleString()}
                          </span>
                        </div>
                        {run.error && (
                          <div style={{ fontSize: '10px', color: '#F44336', fontFamily: 'monospace' }}>
                            {run.error}
                          </div>
                        )}
                      </div>
                    ))
                )}
              </div>
            </div>
          ) : (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#666',
              fontSize: '13px'
            }}>
              Select a job to view details
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
