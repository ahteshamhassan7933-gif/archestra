import { NextApiRequest, NextApiResponse } from 'next';
import { getWorkflows } from '../../services/mcp-apps';

const workflowsHandler = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const workflows = await getWorkflows();
    res.status(200).json(workflows);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch workflows' });
  }
