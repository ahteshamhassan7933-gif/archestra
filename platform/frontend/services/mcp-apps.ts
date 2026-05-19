import axios from 'axios';

const getWorkflows = async () => {
  try {
    const response = await axios.get('https://example.com/mcp-apps/workflows');
    return response.data;
  } catch (error) {
    throw error;
  }
};
