// NextBid Dashboard JavaScript

// Server action handler
async function serverAction(action, tradeline = null) {
  const endpoint = tradeline
    ? `/api/server/${action}/${tradeline}`
    : `/api/server/${action}`;

  try {
    showModal('Processing...', 'Executing action...');

    const response = await fetch(endpoint, { method: 'POST' });
    const result = await response.json();

    showModal(
      result.success ? 'Success' : 'Error',
      JSON.stringify(result, null, 2)
    );

    // Refresh page after successful action
    if (result.success) {
      setTimeout(() => location.reload(), 2000);
    }
  } catch (error) {
    showModal('Error', error.message);
  }
}

// View logs for a tradeline
async function viewLogs(tradeline) {
  try {
    const response = await fetch(`/api/server/logs/${tradeline}?lines=100`);
    const result = await response.json();

    document.getElementById('logs-title').textContent = `Logs: ${tradeline}`;
    document.getElementById('logs-content').textContent = result.logs || 'No logs available';
    document.getElementById('logs-modal').classList.remove('hidden');
  } catch (error) {
    alert('Failed to fetch logs: ' + error.message);
  }
}

// Show modal
function showModal(title, content) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-result').textContent = content;
  document.getElementById('action-modal').classList.remove('hidden');
}

// Close modal
function closeModal() {
  document.getElementById('action-modal').classList.add('hidden');
}

// Close logs modal
function closeLogsModal() {
  document.getElementById('logs-modal').classList.add('hidden');
}

// Close modal on outside click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal')) {
    e.target.classList.add('hidden');
  }
});

// Auto-refresh every 30 seconds
let autoRefreshInterval = null;

function startAutoRefresh() {
  autoRefreshInterval = setInterval(() => {
    location.reload();
  }, 30000);
}

function stopAutoRefresh() {
  if (autoRefreshInterval) {
    clearInterval(autoRefreshInterval);
    autoRefreshInterval = null;
  }
}

// Start auto-refresh on page load
// Uncomment to enable: startAutoRefresh();
