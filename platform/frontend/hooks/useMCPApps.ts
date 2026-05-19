import { useState, useEffect } from 'react';
import axios from 'axios';

const useMCPApps = () => {
  const [workflows, setWorkflows] = useState([]);
  const [error, setError] = useState(null);

  const getWorkflows = async () => {
    try {
      const response = await axios.get('/api/mcp-apps/workflows');
      setWorkflows(response.data);
    } catch (error) {
      setError(error);
    }
  };
