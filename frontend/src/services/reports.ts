import { api } from './api';

export const reportService = {
  async previewReport(data: {
    project_id: number;
    title: string;
    report_type: string;
    date_range_start?: string;
    date_range_end?: string;
  }): Promise<any> {
    const res = await api.post('/reports/preview', data);
    return res.data;
  },

  async saveReport(data: {
    project_id: number;
    title: string;
    report_type: string;
    date_range_start?: string;
    date_range_end?: string;
  }): Promise<any> {
    const res = await api.post('/reports/save', data);
    return res.data;
  },

  async getHistory(projectId: number): Promise<any[]> {
    const res = await api.get(`/reports/history/${projectId}`);
    return res.data;
  },

  async downloadReport(reportId: number, format: 'markdown' | 'html' | 'pdf' | 'csv' = 'markdown', title = 'Report'): Promise<void> {
    const res = await api.get(`/reports/${reportId}/download?format=${format}`, {
      responseType: 'blob'
    });
    const mimeTypes: Record<string, string> = {
      markdown: 'text/markdown;charset=utf-8',
      html: 'text/html;charset=utf-8',
      pdf: 'text/html;charset=utf-8',
      csv: 'text/csv;charset=utf-8'
    };
    const extensions: Record<string, string> = {
      markdown: 'md',
      html: 'html',
      pdf: 'html',
      csv: 'csv'
    };
    const blob = new Blob([res.data], { type: mimeTypes[format] || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    if (format === 'pdf') {
      const printWindow = window.open(url, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title.replace(/[^a-z0-9]/gi, '_')}.${extensions[format] || 'txt'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
