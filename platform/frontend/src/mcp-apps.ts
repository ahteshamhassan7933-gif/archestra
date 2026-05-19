import { useState, useEffect } from 'react';
import { useMCPApps } from '../hooks/useMCPApps';

const MCPApps = () => {
  const [workflows, setWorkflows] = useState([]);
  const { getWorkflows } = useMCPApps();

  useEffect(() => {
    const fetchWorkflows = async () => {
      const workflows = await getWorkflows();
      setWorkflows(workflows);
    };
    fetchWorkflows();
  }, [getWorkflows]);

  const handleEditNode = (node) => {
    // Implement edit node functionality
  };

  return (
    <div>
      {workflows.map((workflow) => (
        <div key={workflow.id}>
