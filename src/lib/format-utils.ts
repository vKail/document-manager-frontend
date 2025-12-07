
export const formatDate = (dateString: string) => {
  if (!dateString) return "Fecha inválida";
  try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Fecha inválida";
      return date.toLocaleDateString('es-ES', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
      });
  } catch {
      return "Fecha inválida";
  }
};

export const formatTime = (dateString: string) => {
  if (!dateString) return "";
  try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "";
      return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return dateString;
  }
};

export const getStatusLabel = (status: string) => {
  if (!status) return 'Desconocido';
  switch (status.toUpperCase()) {
      case 'INBOX': return 'Recibidos';
      case 'SENT': return 'Enviado';
      case 'OUTBOX': return 'Enviado'; // Handle both just in case
      case 'DRAFT': return 'Borrador';
      case 'DRAFTS': return 'Borradores';
      default: return status;
  }
};

export const getStatusColor = (status: string) => {
  if (!status) return 'secondary';
  switch (status.toUpperCase()) {
      case 'INBOX': return 'default'; // Blue-ish usually or Primary
      case 'SENT': 
      case 'OUTBOX': return 'success'; // Green-ish (need to check if variant exists, otherwise use custom class)
      case 'DRAFT': 
      case 'DRAFTS': return 'secondary'; // Gray/Yellow
      default: return 'outline';
  }
};
