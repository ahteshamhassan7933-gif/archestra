--- a/platform/frontend/src/pages/create-agent.tsx
+++ b/platform/frontend/src/pages/create-agent.tsx
@@ -0,0 +1,55 @@
+import React, { useState } from 'react';
+import { useRouter } from 'next/router';
+import axios from 'axios';
+
+const CreateAgent = () => {
+  const router = useRouter();
+  const [templateId, setTemplateId] = useState(null);
+  const [agentName, setAgentName] = useState('');
+  const [systemPrompt, setSystemPrompt] = useState('');
+  const [model, setModel] = useState('');
+  const [toolAssignments, setToolAssignments] = useState([]);
+
+  const handleSubmit = async (event) => {
+    event.preventDefault();
+    try {
+      const response = await axios.post('/api/agents', {
+        name: agentName,
+        systemPrompt,
+        model,
+        toolAssignments,
+      });
+      router.push({
+        pathname: '/agents',
+      });
+    } catch (error) {
+      console.error(error);
+    }
+  };
+
+  React.useEffect(() => {
+    if (router.query.templateId) {
+      setTemplateId(router.query.templateId);
+    }
+  }, [router.query.templateId]);
+
+  return (
+    <div>
+      <h1>Create Agent</h1>
+      <form onSubmit={handleSubmit}>
+        <label>
+          Agent Name:
+          <input type="text" value={agentName} onChange={(event) => setAgentName(event.target.value)} />
+        </label>
+        <label>
+          System Prompt:
+          <input type="text" value={systemPrompt} onChange={(event) => setSystemPrompt(event.target.value)} />
+        </label>
+        <label>
+          Model:
+          <input type="text" value={model} onChange={(event) => setModel(event.target.value)} />
+        </label>
+        <label>
+          Tool Assignments:
+          <input type="text" value={toolAssignments.join(',')} onChange={(event) => setToolAssignments(event.target.value.split(','))} />
+        </label>
+        <button type="submit">Create Agent</button>
+      </form>
+    </div>
+  );
+};
+
+export default CreateAgent;
