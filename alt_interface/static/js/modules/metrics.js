import { AppState } from './AppState.js';
import { postJson } from './api.js';
import { enhancedCharts } from './enhanced-charts.js';

function setTextWithPrefix(prefix, id, text) {
    const el = document.getElementById(prefix + id);
    if (el) el.textContent = text;
}

export async function updateCpuInfo() {
    const isClient = AppState.activeView === 'client';
    const prefix = isClient ? 'client-' : '';
    const endpoint = isClient ? '/client-cpu-info' : '/cpu-info';
    const data = await postJson(endpoint, { ip: AppState.activeClientIp });
    if (!data) return;
    setTextWithPrefix(prefix, 'cpu-processor', data.processor);
    setTextWithPrefix(prefix, 'cpu-cores', data.physical_cores);
    setTextWithPrefix(prefix, 'cpu-threads', data.total_threads);
    setTextWithPrefix(prefix, 'cpu-usage', data.overall_usage_display || data.overall_usage);
    setTextWithPrefix(prefix, 'cpu-frequency', data.current_frequency);
    enhancedCharts.updateCPUChart(data, prefix);
}

export async function updateMemoryInfo() {
    const isClient = AppState.activeView === 'client';
    const prefix = isClient ? 'client-' : '';
    const endpoint = isClient ? '/client-memory-info' : '/memory-info';
    const data = await postJson(endpoint, { ip: AppState.activeClientIp });
    if (!data) return;
    setTextWithPrefix(prefix, 'mem-total', data.total);
    setTextWithPrefix(prefix, 'mem-used', `${data.used} (${data.percent}%)`);
    setTextWithPrefix(prefix, 'mem-available', data.available);
    if (data.swap) {
        setTextWithPrefix(prefix, 'swap-total', data.swap.total || 'N/A');
        setTextWithPrefix(prefix, 'swap-used', data.swap.used || 'N/A');
        setTextWithPrefix(prefix, 'swap-free', data.swap.free || 'N/A');
    }
    enhancedCharts.updateMemoryChart(data, prefix);
}

export async function updateDiskInfo() {
    const endpoint = '/disk-info';
    const data = await postJson(endpoint, { ip: AppState.activeClientIp });
    if (!data) return;
    const prefix = AppState.activeView === 'client' ? 'client-' : '';
    if (data.io_rates) {
        setTextWithPrefix(prefix, 'disk-read-rate', `${(data.io_rates.read_bytes / 1024).toFixed(2)} KB/s`);
        setTextWithPrefix(prefix, 'disk-write-rate', `${(data.io_rates.write_bytes / 1024).toFixed(2)} KB/s`);
        setTextWithPrefix(prefix, 'disk-read-iops', data.io_rates.read_count || 'N/A');
        setTextWithPrefix(prefix, 'disk-write-iops', data.io_rates.write_count || 'N/A');
    }
    enhancedCharts.updateDiskChart(data, prefix);
    const diskDetails = document.getElementById(prefix + 'disk-details');
    if (!diskDetails) return;
    diskDetails.innerHTML = '';
    if (Array.isArray(data)) {
        data.forEach(partition => {
            const row = document.createElement('div');
            row.className = 'spec-row-dynamic mb-3';
            row.innerHTML = `
                    <strong class="spec-label d-block">${partition.mountpoint} (${partition.device})</strong>
                    <div class="progress" style="height: 20px;">
                        <div class="progress-bar bg-success" role="progressbar" style="width: ${partition.percent}%;" 
                            aria-valuenow="${partition.percent}" aria-valuemin="0" aria-valuemax="100">
                            ${partition.percent}%
                        </div>
                    </div>
                    <small>${partition.used} usados de ${partition.total_size}</small>
                `;
            diskDetails.appendChild(row);
        });
    }
}

export async function updateNetworkInfo() {
    const isClient = AppState.activeView === 'client';
    const prefix = isClient ? 'client-' : '';
    const endpoint = isClient ? '/client-network-info' : '/network-info';
    const data = await postJson(endpoint, { ip: AppState.activeClientIp });
    if (!data) return;
    setTextWithPrefix(prefix, 'net-upload', data.upload);
    setTextWithPrefix(prefix, 'net-download', data.download);
    enhancedCharts.updateNetworkChart(data, prefix);
}

export async function updateProcessesInfo() {
    const endpoint = '/processes-info';
    const data = await postJson(endpoint, { ip: AppState.activeClientIp });
    if (!data) return;
    const prefix = AppState.activeView === 'client' ? 'client-' : '';
    setTextWithPrefix(prefix, 'processes-total', data.total_processes || 'N/A');
    setTextWithPrefix(prefix, 'processes-running', data.running_processes || 'N/A');
    setTextWithPrefix(prefix, 'processes-sleeping', data.sleeping_processes || 'N/A');
    setTextWithPrefix(prefix, 'processes-zombie', data.zombie_processes || 'N/A');
    if (data.processes_list) {
        updateProcessesList(data.processes_list, prefix);
    }
    enhancedCharts.updateProcessesChart(data, prefix);
}

function updateProcessesList(processesList, prefix = '') {
    const processesContainer = document.getElementById(prefix + 'processes-list');
    if (!processesContainer) return;
    processesContainer.innerHTML = '';
    if (!processesList || processesList.length === 0) {
        processesContainer.innerHTML = '<p class="text-muted">Nenhum processo encontrado</p>';
        return;
    }
    const table = document.createElement('table');
    table.className = 'table table-striped table-hover table-sm';
    const thead = document.createElement('thead');
    thead.className = 'table-dark';
    thead.innerHTML = `
        <tr>
            <th>PID</th>
            <th>Nome</th>
            <th>CPU %</th>
            <th>Memória %</th>
            <th>Status</th>
            <th>Usuário</th>
        </tr>
    `;
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    processesList.forEach(process => {
        const row = document.createElement('tr');
        let rowClass = '';
        if (process.cpu_percent > 50) {
            rowClass = 'table-danger';
        } else if (process.cpu_percent > 20) {
            rowClass = 'table-warning';
        }
        row.className = rowClass;
        row.innerHTML = `
            <td><code>${process.pid}</code></td>
            <td><span class="fw-bold">${process.name}</span></td>
            <td><span class="badge ${process.cpu_percent > 50 ? 'bg-danger' : process.cpu_percent > 20 ? 'bg-warning' : 'bg-success'}">${process.cpu_percent}%</span></td>
            <td><span class="badge ${process.memory_percent > 10 ? 'bg-danger' : process.memory_percent > 5 ? 'bg-warning' : 'bg-info'}">${process.memory_percent}%</span></td>
            <td><span class="badge ${process.status === 'running' ? 'bg-success' : process.status === 'sleeping' ? 'bg-secondary' : 'bg-danger'}">${process.status}</span></td>
            <td><small>${process.username}</small></td>
        `;
        tbody.appendChild(row);
    });
    table.appendChild(tbody);
    processesContainer.appendChild(table);
}

export async function updateTemperatureInfo() {
    const endpoint = '/temperature-info';
    const data = await postJson(endpoint, { ip: AppState.activeClientIp });
    if (!data) return;
    const prefix = AppState.activeView === 'client' ? 'client-' : '';
    setTextWithPrefix(prefix, 'temp-cpu', `${data.cpu || 0}°C`);
    setTextWithPrefix(prefix, 'temp-average', `${data.average || 0}°C`);
    setTextWithPrefix(prefix, 'temp-max', `${data.max || 0}°C`);
    let status = 'Normal';
    const temp = data.cpu || 0;
    if (temp > 80) status = 'Crítico';
    else if (temp > 70) status = 'Alto';
    else if (temp > 60) status = 'Moderado';
    setTextWithPrefix(prefix, 'temp-status', status);
    enhancedCharts.updateTemperatureChart(data, prefix);
}

export const updateFunctions = {
    'cpu': updateCpuInfo,
    'memory': updateMemoryInfo,
    'disk': updateDiskInfo,
    'network': updateNetworkInfo,
    'processes': updateProcessesInfo,
    'temperature': updateTemperatureInfo,
    'client-cpu': updateCpuInfo,
    'client-memory': updateMemoryInfo,
    'client-network': updateNetworkInfo
};


