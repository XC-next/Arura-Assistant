import React, { useState } from 'react';
import { Modal } from './Modal';
import { FileNode } from './VSCodeEditor';

interface GitHubPushModalProps {
  isOpen: boolean;
  onClose: () => void;
  files: FileNode[];
  initialRepoName: string;
}

export const GitHubPushModal: React.FC<GitHubPushModalProps> = ({ isOpen, onClose, files, initialRepoName }) => {
  const [pat, setPat] = useState('');
  const [repoName, setRepoName] = useState(initialRepoName.replace(/[^a-zA-Z0-9-_]/g, '-') || 'arura-my-project');
  const [isPushing, setIsPushing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePush = async () => {
    if (!pat.trim() || !repoName.trim() || files.length === 0) return;
    
    setIsPushing(true);
    setStatus('Creating repository...');
    setError(null);

    try {
      // 1. Create Repo
      const createRepoRes = await fetch('https://api.github.com/user/repos', {
        method: 'POST',
        headers: {
          'Authorization': `token ${pat}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: repoName,
          private: false,
          description: 'Created by Arura AI Assistant',
          auto_init: true // Create with an initial commit to get the default branch
        })
      });

      if (!createRepoRes.ok) {
        throw new Error(`Failed to create repository: ${createRepoRes.statusText}`);
      }
      const repoData = await createRepoRes.json();
      const owner = repoData.owner.login;
      
      // 2. Upload files sequentially using PUT content API
      for (let file of files) {
        setStatus(`Pushing ${file.name}...`);
        
        // Base64 encode the content (handling utf-8 correctly)
        // Convert string to utf-8 bytes, then to base64
        const utf8Bytes = new TextEncoder().encode(file.content);
        const base64Content = btoa(String.fromCharCode(...utf8Bytes));

        const putRes = await fetch(`https://api.github.com/repos/${owner}/${repoName}/contents/${file.name}`, {
          method: 'PUT',
          headers: {
            'Authorization': `token ${pat}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: `Add ${file.name} via Arura AI`,
            content: base64Content,
          })
        });

        if (!putRes.ok) {
          throw new Error(`Failed to push ${file.name}`);
        }
      }

      setStatus('Successfully pushed to GitHub!');
      setTimeout(() => {
        onClose();
        setStatus(null);
      }, 2000);
      
      // Open the repo in a new tab
      window.open(repoData.html_url, '_blank');
      
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred during push.');
      setStatus(null);
    } finally {
      setIsPushing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#0c0c0e] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-display text-white tracking-wide">Push to GitHub</h2>
          <p className="text-sm text-gray-400 mt-1 leading-relaxed">
            Deploy your code directly to a new GitHub repository. You'll need a Personal Access Token (classic) with `repo` scope.
          </p>
        </div>
        
        <div className="p-6 space-y-4 flex-1">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm p-3 rounded-lg">
              {error}
            </div>
          )}
          {status && (
            <div className="bg-arura-cyan/10 border border-arura-cyan/30 text-arura-cyan text-sm p-3 rounded-lg flex items-center gap-2">
              {isPushing && <div className="w-3 h-3 border-2 border-arura-cyan border-t-transparent rounded-full animate-spin"></div>}
              {status}
            </div>
          )}

          <div>
            <label className="block text-xs font-mono text-gray-500 uppercase tracking-widest mb-1.5 ml-1">Repository Name</label>
            <input 
              type="text" 
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-arura-cyan transition-colors"
              placeholder="my-awesome-app"
            />
          </div>
          <div>
            <label className="block text-xs font-mono text-gray-500 uppercase tracking-widest mb-1.5 ml-1 flex justify-between">
              <span>Personal Access Token</span>
              <a href="https://github.com/settings/tokens/new" target="_blank" rel="noreferrer" className="text-arura-cyan hover:underline capitalize">Get Token</a>
            </label>
            <input 
              type="password" 
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-arura-cyan transition-colors"
              placeholder="ghp_****************************"
            />
          </div>
        </div>

        <div className="p-4 bg-white/5 border-t border-white/10 flex justify-end gap-3">
          <button 
            onClick={onClose}
            disabled={isPushing}
            className="px-5 py-2.5 rounded-lg text-sm text-gray-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handlePush}
            disabled={isPushing || !pat || !repoName}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-arura-cyan text-black hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isPushing ? 'Pushing...' : 'Push Code'}
          </button>
        </div>
      </div>
    </div>
  );
};
