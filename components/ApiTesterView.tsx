import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';

interface KeyValue {
    key: string;
    value: string;
    enabled: boolean;
}

interface FormDataParam {
    key: string;
    value: any;
    type: 'text' | 'file';
    enabled: boolean;
}

export interface EnvironmentVariable {
    key: string;
    value: string;
    enabled: boolean;
}

export interface Environment {
    id: string;
    name: string;
    variables: EnvironmentVariable[];
}

interface RequestHistoryItem {
    id: string;
    method: string;
    url: string;
    timestamp: number;
    status: number;
    time: number;
    type: 'history' | 'saved';
    name?: string;
    // Store request details to reload
    request: {
        method: string;
        url: string;
        headers: KeyValue[];
        params: KeyValue[];
        body: string;
        authType: 'none' | 'bearer' | 'basic';
        authBearerToken: string;
        authBasicUser: string;
        authBasicPass: string;
        bodyType?: 'raw' | 'form-data' | 'x-www-form-urlencoded' | 'graphql';
        formDataParams?: FormDataParam[];
        urlEncodedParams?: KeyValue[];
        graphqlQuery?: string;
        graphqlVariables?: string;
    }
}

export const ApiTesterView: React.FC = () => {
    // Left sidebar state
    const [showSidebar, setShowSidebar] = useState(true);
    const [history, setHistory] = useState<RequestHistoryItem[]>([]);
    
    // Environments State
    const [environments, setEnvironments] = useState<Environment[]>([
        { id: 'default', name: 'Global', variables: [{ key: 'base_url', value: 'https://jsonplaceholder.typicode.com', enabled: true }] }
    ]);
    const [activeEnvId, setActiveEnvId] = useState<string>('default');
    const [showEnvModal, setShowEnvModal] = useState(false);

    // Request State
    const [connectionType, setConnectionType] = useState<'http' | 'ws' | 'sse'>('http');
    const [url, setUrl] = useState('{{base_url}}/todos/1');
    const [method, setMethod] = useState('GET');
    const [bodyType, setBodyType] = useState<'raw' | 'form-data' | 'x-www-form-urlencoded' | 'graphql'>('raw');
    const [requestBody, setRequestBody] = useState('');
    const [graphqlQuery, setGraphqlQuery] = useState('');
    const [graphqlVariables, setGraphqlVariables] = useState('{\n}');
    const [formDataParams, setFormDataParams] = useState<FormDataParam[]>([{ key: '', value: '', type: 'text', enabled: true }]);
    const [urlEncodedParams, setUrlEncodedParams] = useState<KeyValue[]>([{ key: '', value: '', enabled: true }]);
    const [headers, setHeaders] = useState<KeyValue[]>([
        { key: 'Content-Type', value: 'application/json', enabled: true },
        { key: '', value: '', enabled: true }
    ]);
    const [params, setParams] = useState<KeyValue[]>([
        { key: '', value: '', enabled: true }
    ]);
    const [authType, setAuthType] = useState<'none' | 'bearer' | 'basic'>('none');
    const [authBearerToken, setAuthBearerToken] = useState('');
    const [authBasicUser, setAuthBasicUser] = useState('');
    const [authBasicPass, setAuthBasicPass] = useState('');
    const [activeTab, setActiveTab] = useState<'params' | 'body' | 'headers' | 'auth' | 'code'>('params');
    const [codeLang, setCodeLang] = useState<'curl' | 'fetch' | 'axios' | 'python'>('fetch');

    // WS & SSE State
    const [wsMessages, setWsMessages] = useState<{type: 'sent' | 'received' | 'info' | 'error', data: string, timestamp: number}[]>([]);
    const [wsInput, setWsInput] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);
    const sseRef = useRef<EventSource | null>(null);

    // Response State
    const [responseBody, setResponseBody] = useState('');
    const [responseHeaders, setResponseHeaders] = useState<KeyValue[]>([]);
    const [responseStatus, setResponseStatus] = useState<number | null>(null);
    const [responseStatusText, setResponseStatusText] = useState('');
    const [responseTime, setResponseTime] = useState<number | null>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [activeResTab, setActiveResTab] = useState<'body' | 'headers'>('body');
    const [showHelp, setShowHelp] = useState(false);

    // Initialize history from localStorage
    useEffect(() => {
        const savedHistory = localStorage.getItem('api_tester_history');
        if (savedHistory) {
            try { setHistory(JSON.parse(savedHistory)); } catch (e) { }
        }
        const savedEnvs = localStorage.getItem('api_tester_envs');
        if (savedEnvs) {
            try { setEnvironments(JSON.parse(savedEnvs)); } catch (e) { }
        }
    }, []);

    const saveHistory = (newHistory: RequestHistoryItem[]) => {
        setHistory(newHistory);
        localStorage.setItem('api_tester_history', JSON.stringify(newHistory));
    };

    const saveEnvironments = (newEnvs: Environment[]) => {
        setEnvironments(newEnvs);
        localStorage.setItem('api_tester_envs', JSON.stringify(newEnvs));
    };

    const resolveVariables = (text: string) => {
        const env = environments.find(e => e.id === activeEnvId);
        if (!env || typeof text !== 'string') return text;
        let result = text;
        env.variables.filter(v => v.enabled && v.key).forEach(v => {
            const regex = new RegExp(`{{${v.key}}}`, 'g');
            result = result.replace(regex, v.value);
        });
        return result;
    };

    const handleKeyValueChange = (
        state: KeyValue[], 
        setter: React.Dispatch<React.SetStateAction<KeyValue[]>>, 
        index: number, 
        field: keyof KeyValue, 
        value: string | boolean
    ) => {
        const newList = [...state];
        newList[index] = { ...newList[index], [field]: value };
        
        if (index === state.length - 1 && field === 'key' && value !== '') {
            newList.push({ key: '', value: '', enabled: true });
        }
        setter(newList);
    };

    const removeKeyValue = (state: KeyValue[], setter: React.Dispatch<React.SetStateAction<KeyValue[]>>, index: number) => {
        if (state.length > 1) {
            setter(state.filter((_, i) => i !== index));
        } else {
            setter([{ key: '', value: '', enabled: true }]);
        }
    };

    const buildUrlWithParams = () => {
        try {
            const resolvedUrl = resolveVariables(url);
            const urlObj = new URL(resolvedUrl.includes('://') ? resolvedUrl : `http://${resolvedUrl}`);
            
            // Clear existing search params and append enabled ones from state
            const currentParams = new URLSearchParams(urlObj.search);
            
            // We only append params from state if they are enabled
            params.forEach(p => {
                if (p.key.trim() && p.enabled) {
                    urlObj.searchParams.set(resolveVariables(p.key.trim()), resolveVariables(p.value));
                }
            });
            
            return urlObj.toString();
        } catch (e) {
            // If URL is invalid, just fallback to raw URL
            return resolveVariables(url);
        }
    };

    const getEffectiveHeaders = () => {
        const fetchHeaders: Record<string, string> = {};
        headers.forEach(h => {
            if (h.key.trim() && h.enabled) fetchHeaders[resolveVariables(h.key.trim())] = resolveVariables(h.value);
        });
        if (authType === 'bearer' && authBearerToken) {
            fetchHeaders['Authorization'] = `Bearer ${resolveVariables(authBearerToken)}`;
        } else if (authType === 'basic' && authBasicUser && authBasicPass) {
            fetchHeaders['Authorization'] = `Basic ${btoa(`${resolveVariables(authBasicUser)}:${resolveVariables(authBasicPass)}`)}`;
        }
        if (method !== 'GET' && method !== 'HEAD') {
            if (bodyType === 'raw' || bodyType === 'graphql') {
                if (!fetchHeaders['Content-Type'] && !fetchHeaders['content-type']) {
                    fetchHeaders['Content-Type'] = 'application/json';
                }
            } else if (bodyType === 'x-www-form-urlencoded') {
                fetchHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
            }
        }
        return fetchHeaders;
    };

    const buildCodeSnippet = () => {
        const reqUrl = buildUrlWithParams();
        const reqHeaders = getEffectiveHeaders();
        const hasBody = method !== 'GET' && method !== 'HEAD';
        
        let finalBodyStr = '';
        if (hasBody) {
            if (bodyType === 'raw') finalBodyStr = resolveVariables(requestBody);
            else if (bodyType === 'graphql') {
                let varsObj = {};
                try { varsObj = JSON.parse(resolveVariables(graphqlVariables)); } catch (e) {}
                finalBodyStr = JSON.stringify({
                    query: resolveVariables(graphqlQuery),
                    variables: varsObj
                });
            }
            else if (bodyType === 'x-www-form-urlencoded') {
                 const urlEncoded = new URLSearchParams();
                 urlEncodedParams.forEach(p => {
                     if (p.enabled && p.key.trim()) urlEncoded.append(resolveVariables(p.key.trim()), resolveVariables(p.value));
                 });
                 finalBodyStr = urlEncoded.toString();
            } else if (bodyType === 'form-data') {
                 finalBodyStr = 'FormData is not fully supported in generated snippets yet.';
            }
        }
        
        if (codeLang === 'curl') {
            let curl = `curl -X ${method} '${reqUrl}'`;
            Object.entries(reqHeaders).forEach(([k, v]) => {
                curl += ` \\\n  -H '${k}: ${v}'`;
            });
            if (hasBody) {
                const escapedBody = finalBodyStr.replace(/'/g, "'\\''");
                curl += ` \\\n  -d '${escapedBody}'`;
            }
            return curl;
        } else if (codeLang === 'fetch') {
            let fetchCode = `fetch('${reqUrl}', {\n  method: '${method}',`;
            if (Object.keys(reqHeaders).length > 0) {
                fetchCode += `\n  headers: {\n`;
                Object.entries(reqHeaders).forEach(([k, v]) => {
                    fetchCode += `    '${k}': '${v}',\n`;
                });
                fetchCode += `  },`;
            }
            if (hasBody) {
                fetchCode += `\n  body: ${JSON.stringify(finalBodyStr)},`;
            }
            fetchCode += `\n})\n.then(response => response.text())\n.then(data => console.log(data))\n.catch(error => console.error(error));`;
            return fetchCode;
        } else if (codeLang === 'axios') {
            let axiosCode = `const axios = require('axios');\n\nlet config = {\n  method: '${method.toLowerCase()}',\n  maxBodyLength: Infinity,\n  url: '${reqUrl}',`;
            if (Object.keys(reqHeaders).length > 0) {
                axiosCode += `\n  headers: {\n`;
                Object.entries(reqHeaders).forEach(([k, v]) => {
                    axiosCode += `    '${k}': '${v}',\n`;
                });
                axiosCode += `  },`;
            }
            if (hasBody) {
                axiosCode += `\n  data: ${JSON.stringify(finalBodyStr)}`;
            }
            axiosCode += `\n};\n\naxios.request(config)\n.then((response) => {\n  console.log(JSON.stringify(response.data));\n})\n.catch((error) => {\n  console.log(error);\n});`;
            return axiosCode;
        } else if (codeLang === 'python') {
            let pyCode = `import requests\n\nurl = "${reqUrl}"\n`;
            if (Object.keys(reqHeaders).length > 0) {
                pyCode += `\nheaders = {\n`;
                Object.entries(reqHeaders).forEach(([k, v]) => {
                    pyCode += `  "${k}": "${v.replace(/"/g, '\\"')}",\n`;
                });
                pyCode += `}\n`;
            }
            
            if (hasBody) {
                let pyBody = finalBodyStr.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
                pyCode += `\npayload = "${pyBody}"\n`;
            }
            
            pyCode += `\nresponse = requests.request("${method}", url`;
            if (Object.keys(reqHeaders).length > 0) pyCode += `, headers=headers`;
            if (hasBody) pyCode += `, data=payload`;
            pyCode += `)\n\nprint(response.text)`;
            return pyCode;
        }
        return '';
    };

    const disconnectRealtime = () => {
        if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
        }
        if (sseRef.current) {
            sseRef.current.close();
            sseRef.current = null;
        }
        setIsConnected(false);
        setIsFetching(false);
        setWsMessages(prev => [...prev, { type: 'info', data: 'Disconnected', timestamp: Date.now() }]);
    };

    const handleRealtimeConnect = () => {
        if (isConnected) {
            disconnectRealtime();
            return;
        }
        
        const fetchUrl = buildUrlWithParams();
        setWsMessages([{ type: 'info', data: `Connecting to ${fetchUrl}...`, timestamp: Date.now() }]);
        setIsFetching(true);
        
        try {
            if (connectionType === 'ws') {
                const ws = new WebSocket(fetchUrl);
                wsRef.current = ws;
                
                ws.onopen = () => {
                    setIsConnected(true);
                    setIsFetching(false);
                    setWsMessages(prev => [...prev, { type: 'info', data: 'Connected to WebSocket server', timestamp: Date.now() }]);
                };
                
                ws.onmessage = (event) => {
                    setWsMessages(prev => [...prev, { type: 'received', data: event.data, timestamp: Date.now() }]);
                };
                
                ws.onclose = () => {
                    disconnectRealtime();
                };
                
                ws.onerror = (error) => {
                    setWsMessages(prev => [...prev, { type: 'error', data: 'WebSocket error occurred', timestamp: Date.now() }]);
                    disconnectRealtime();
                };
            } else if (connectionType === 'sse') {
                const sse = new EventSource(fetchUrl);
                sseRef.current = sse;
                
                sse.onopen = () => {
                    setIsConnected(true);
                    setIsFetching(false);
                    setWsMessages(prev => [...prev, { type: 'info', data: 'Connected to SSE server', timestamp: Date.now() }]);
                };
                
                sse.onmessage = (event) => {
                    setWsMessages(prev => [...prev, { type: 'received', data: event.data, timestamp: Date.now() }]);
                };
                
                sse.onerror = (error) => {
                    setWsMessages(prev => [...prev, { type: 'error', data: 'SSE error occurred', timestamp: Date.now() }]);
                };
            }
        } catch (e: any) {
            setWsMessages(prev => [...prev, { type: 'error', data: `Error: ${e.message}`, timestamp: Date.now() }]);
            setIsFetching(false);
        }
    };
    
    const handleWsSend = () => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wsInput.trim()) {
            wsRef.current.send(wsInput);
            setWsMessages(prev => [...prev, { type: 'sent', data: wsInput, timestamp: Date.now() }]);
            setWsInput('');
        }
    };

    const handleFetch = async () => {
        if (!url.trim()) return;
        
        if (connectionType !== 'http') {
            handleRealtimeConnect();
            return;
        }

        setIsFetching(true);
        setResponseBody('');
        setResponseHeaders([]);
        setResponseStatus(null);
        setResponseTime(null);
        setActiveResTab('body');
        
        const startTime = Date.now();
        const fetchUrl = buildUrlWithParams();
        
        try {
            const fetchHeaders = getEffectiveHeaders();

            const fetchOptions: RequestInit = {
                method,
                headers: fetchHeaders,
            };

            if (method !== 'GET' && method !== 'HEAD') {
                if (bodyType === 'raw') {
                    fetchOptions.body = resolveVariables(requestBody);
                } else if (bodyType === 'graphql') {
                    let varsObj = {};
                    try { varsObj = JSON.parse(resolveVariables(graphqlVariables)); } catch (e) {}
                    fetchOptions.body = JSON.stringify({
                        query: resolveVariables(graphqlQuery),
                        variables: varsObj
                    });
                } else if (bodyType === 'form-data') {
                    const formData = new FormData();
                    formDataParams.forEach(p => {
                        if (p.enabled && p.key.trim()) {
                            if (p.type === 'file' && p.value instanceof File) {
                                formData.append(resolveVariables(p.key.trim()), p.value);
                            } else if (p.type === 'text') {
                                formData.append(resolveVariables(p.key.trim()), resolveVariables(typeof p.value === 'string' ? p.value : ''));
                            }
                        }
                    });
                    fetchOptions.body = formData;
                    delete fetchHeaders['Content-Type'];
                    delete fetchHeaders['content-type'];
                } else if (bodyType === 'x-www-form-urlencoded') {
                    const urlEncoded = new URLSearchParams();
                    urlEncodedParams.forEach(p => {
                        if (p.enabled && p.key.trim()) {
                            urlEncoded.append(resolveVariables(p.key.trim()), resolveVariables(p.value));
                        }
                    });
                    fetchOptions.body = urlEncoded.toString();
                }
            }

            const res = await fetch(fetchUrl, fetchOptions);
            const endTime = Date.now();
            const timeTaken = endTime - startTime;
            
            setResponseStatus(res.status);
            setResponseStatusText(res.statusText);
            setResponseTime(timeTaken);
            
            // Parse response headers
            const resHeadersList: KeyValue[] = [];
            res.headers.forEach((val, key) => {
                resHeadersList.push({ key, value: val, enabled: true });
            });
            setResponseHeaders(resHeadersList);

            const data = await res.text();
            
            let formattedBody = data;
            try {
                if (data.trim().startsWith('{') || data.trim().startsWith('[')) {
                    const json = JSON.parse(data);
                    formattedBody = JSON.stringify(json, null, 2);
                }
            } catch (e) {
                // Not JSON, keep as text
            }
            
            setResponseBody(formattedBody);
            
            // Add to history
            const historyItem: RequestHistoryItem = {
                id: Date.now().toString(),
                method,
                url: fetchUrl,
                timestamp: Date.now(),
                status: res.status,
                time: timeTaken,
                type: 'history',
                request: {
                    method, url, headers, params, body: requestBody, authType, authBearerToken, authBasicUser, authBasicPass,
                    bodyType, formDataParams, urlEncodedParams, graphqlQuery, graphqlVariables
                }
            };
            
            const newHistory = [historyItem, ...history.filter(h => h.type === 'history')].slice(0, 50); // Keep last 50
            const savedItems = history.filter(h => h.type === 'saved');
            saveHistory([...savedItems, ...newHistory]);
            
        } catch (error: any) {
            const endTime = Date.now();
            setResponseTime(endTime - startTime);
            setResponseStatus(0);
            setResponseStatusText('Network Error');
            setResponseBody(`Error fetching API:\n${error.message}\n\nNote: If you are trying to fetch an external API from the browser, it might be blocked by CORS (Cross-Origin Resource Sharing).`);
        } finally {
            setIsFetching(false);
        }
    };

    const saveRequest = (item: RequestHistoryItem) => {
        const name = prompt("Enter a name for this saved request:");
        if (name) {
            const savedItem = { ...item, id: Date.now().toString(), type: 'saved' as const, name };
            saveHistory([savedItem, ...history]);
        }
    };
    
    const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        saveHistory(history.filter(h => h.id !== id));
    };

    const loadHistoryItem = (item: RequestHistoryItem) => {
        setMethod(item.request.method);
        setUrl(item.request.url);
        setHeaders(item.request.headers?.length ? item.request.headers : [{ key: '', value: '', enabled: true }]);
        setParams(item.request.params?.length ? item.request.params : [{ key: '', value: '', enabled: true }]);
        setRequestBody(item.request.body || '');
        setAuthType(item.request.authType || 'none');
        setAuthBearerToken(item.request.authBearerToken || '');
        setAuthBasicUser(item.request.authBasicUser || '');
        setAuthBasicPass(item.request.authBasicPass || '');
        setBodyType(item.request.bodyType || 'raw');
        setFormDataParams(item.request.formDataParams || [{ key: '', value: '', type: 'text', enabled: true }]);
        setUrlEncodedParams(item.request.urlEncodedParams || [{ key: '', value: '', enabled: true }]);
        setGraphqlQuery(item.request.graphqlQuery || '');
        setGraphqlVariables(item.request.graphqlVariables || '{\n}');
    };

    const clearHistory = () => {
        if(confirm('Are you sure you want to clear all history? Saved items will be kept.')) {
            saveHistory(history.filter(h => h.type === 'saved'));
        }
    };

    const exportCollections = () => {
        const data = JSON.stringify(history.filter(h => h.type === 'saved'), null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'api_tester_collections.json';
        a.click();
        URL.revokeObjectURL(url);
    };

    const importCollections = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target?.result as string) as RequestHistoryItem[];
                if (Array.isArray(data)) {
                    const newHistory = [...data, ...history];
                    const uniqueHistory = Array.from(new Map(newHistory.map(item => [item.id, item])).values());
                    saveHistory(uniqueHistory);
                    alert('Collections imported successfully!');
                } else {
                    alert('Invalid format.');
                }
            } catch (error) {
                alert('Failed to import collections. Invalid format.');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const getStatusColor = (status: number | null) => {
        if (!status) return 'text-gray-500';
        if (status >= 200 && status < 300) return 'text-green-400';
        if (status >= 300 && status < 400) return 'text-blue-400';
        if (status >= 400 && status < 500) return 'text-orange-400';
        return 'text-red-500';
    };

    const renderKeyValueTable = (
        items: KeyValue[], 
        setter: React.Dispatch<React.SetStateAction<KeyValue[]>>, 
        placeholderKey: string, 
        placeholderValue: string
    ) => (
        <div className="flex flex-col gap-2">
            {items.map((h, i) => (
                <div key={i} className="flex gap-2 items-center">
                    <input 
                        type="checkbox" 
                        checked={h.enabled} 
                        onChange={e => handleKeyValueChange(items, setter, i, 'enabled', e.target.checked)} 
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-indigo-500 cursor-pointer flex-shrink-0"
                    />
                    <input 
                        type="text" 
                        placeholder={placeholderKey} 
                        value={h.key} 
                        onChange={e => handleKeyValueChange(items, setter, i, 'key', e.target.value)}
                        className="flex-1 bg-black/20 border border-white/5 rounded px-3 py-2 text-sm text-gray-300 focus:border-indigo-500/50 outline-none font-mono min-w-[100px]"
                    />
                    <input 
                        type="text" 
                        placeholder={placeholderValue} 
                        value={h.value} 
                        onChange={e => handleKeyValueChange(items, setter, i, 'value', e.target.value)}
                        className="flex-1 bg-black/20 border border-white/5 rounded px-3 py-2 text-sm text-gray-300 focus:border-indigo-500/50 outline-none font-mono min-w-[100px]"
                    />
                    <button onClick={() => removeKeyValue(items, setter, i)} className="text-gray-500 hover:text-red-400 p-2 transition-colors rounded hover:bg-white/5 flex-shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
            ))}
        </div>
    );

    const handleFormDataChange = (index: number, field: keyof FormDataParam, value: any) => {
        const newList = [...formDataParams];
        newList[index] = { ...newList[index], [field]: value };
        if (field === 'type' && value === 'text') {
            newList[index].value = ''; // Reset value when switching type
        }
        if (index === formDataParams.length - 1 && field === 'key' && value !== '') {
            newList.push({ key: '', value: '', type: 'text', enabled: true });
        }
        setFormDataParams(newList);
    };

    const renderFormDataTable = () => (
        <div className="flex flex-col gap-2">
            {formDataParams.map((p, i) => (
                <div key={i} className="flex gap-2 items-center">
                    <input 
                        type="checkbox" 
                        checked={p.enabled} 
                        onChange={e => handleFormDataChange(i, 'enabled', e.target.checked)} 
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-indigo-500 cursor-pointer flex-shrink-0"
                    />
                    <input 
                        type="text" 
                        placeholder="Key" 
                        value={p.key} 
                        onChange={e => handleFormDataChange(i, 'key', e.target.value)}
                        className="flex-1 bg-black/20 border border-white/5 rounded px-3 py-2 text-sm text-gray-300 focus:border-indigo-500/50 outline-none font-mono min-w-[100px] max-w-[200px]"
                    />
                    <select
                        value={p.type}
                        onChange={e => handleFormDataChange(i, 'type', e.target.value)}
                        className="bg-black/20 border border-white/5 rounded px-2 py-2 text-sm text-gray-300 focus:border-indigo-500/50 outline-none"
                    >
                        <option value="text">Text</option>
                        <option value="file">File</option>
                    </select>
                    {p.type === 'text' ? (
                        <input 
                            type="text" 
                            placeholder="Value" 
                            value={typeof p.value === 'string' ? p.value : ''} 
                            onChange={e => handleFormDataChange(i, 'value', e.target.value)}
                            className="flex-1 bg-black/20 border border-white/5 rounded px-3 py-2 text-sm text-gray-300 focus:border-indigo-500/50 outline-none font-mono min-w-[100px]"
                        />
                    ) : (
                        <input
                            type="file"
                            onChange={e => handleFormDataChange(i, 'value', e.target.files?.[0] || '')}
                            className="flex-1 bg-black/20 border border-white/5 rounded px-3 py-1.5 text-sm text-gray-300 focus:border-indigo-500/50 outline-none min-w-[100px] file:mr-4 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-500/10 file:text-indigo-400 hover:file:bg-indigo-500/20"
                        />
                    )}
                    
                    <button onClick={() => {
                        if (formDataParams.length > 1) {
                            setFormDataParams(formDataParams.filter((_, idx) => idx !== i));
                        } else {
                            setFormDataParams([{ key: '', value: '', type: 'text', enabled: true }]);
                        }
                    }} className="text-gray-500 hover:text-red-400 p-2 transition-colors rounded hover:bg-white/5 flex-shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
            ))}
        </div>
    );

    const savedRequests = history.filter(h => h.type === 'saved');
    const historyRequests = history.filter(h => h.type === 'history');

    return (
        <div className="flex-1 flex flex-col h-full bg-black/40 p-2 md:p-4 overflow-hidden relative">
            
            {showEnvModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={() => setShowEnvModal(false)}>
                    <div className="bg-[#0f172a] border border-indigo-500/30 rounded-2xl p-6 max-w-3xl w-full shadow-[0_0_50px_rgba(99,102,241,0.15)] relative h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowEnvModal(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors bg-white/5 rounded-full p-1.5 hover:bg-red-500/20">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 font-display">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-indigo-400"><path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></svg>
                            Environments (បរិស្ថាន)
                        </h3>
                        <p className="text-sm text-gray-400 mb-4">គ្រប់គ្រងអថេរ (Variables) ដូចជា {"{{base_url}}"} សម្រាប់ប្រើប្រាស់នៅក្នុង URL, Headers, និង Body។</p>
                        
                        <div className="flex gap-4 flex-1 overflow-hidden">
                            <div className="w-1/3 border-r border-white/10 flex flex-col pr-4">
                                <button 
                                    onClick={() => {
                                        const newEnv = { id: Date.now().toString(), name: 'New Environment', variables: [{ key: '', value: '', enabled: true }] };
                                        saveEnvironments([...environments, newEnv]);
                                        setActiveEnvId(newEnv.id);
                                    }}
                                    className="mb-2 px-3 py-2 bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 rounded text-sm font-semibold flex items-center justify-center gap-1 transition-colors"
                                >
                                    + Add Environment
                                </button>
                                <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
                                    {environments.map(env => (
                                        <div 
                                            key={env.id} 
                                            onClick={() => setActiveEnvId(env.id)}
                                            className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${activeEnvId === env.id ? 'bg-indigo-500 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}`}
                                        >
                                            <span className="truncate text-sm font-medium">{env.name}</span>
                                            {env.id !== 'default' && (
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if(confirm('Delete this environment?')) {
                                                            const newEnvs = environments.filter(e => e.id !== env.id);
                                                            saveEnvironments(newEnvs);
                                                            if (activeEnvId === env.id) setActiveEnvId('default');
                                                        }
                                                    }}
                                                    className="opacity-50 hover:opacity-100 hover:text-red-300"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            
                            <div className="w-2/3 flex flex-col pl-2 overflow-hidden">
                                {environments.find(e => e.id === activeEnvId) && (
                                    <>
                                        <input 
                                            type="text" 
                                            value={environments.find(e => e.id === activeEnvId)?.name}
                                            onChange={(e) => {
                                                const newEnvs = environments.map(env => env.id === activeEnvId ? { ...env, name: e.target.value } : env);
                                                saveEnvironments(newEnvs);
                                            }}
                                            disabled={activeEnvId === 'default'}
                                            className="bg-black/20 border border-white/10 rounded px-3 py-2 text-sm font-bold text-white mb-4 focus:border-indigo-500/50 outline-none disabled:opacity-70"
                                        />
                                        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
                                            {renderKeyValueTable(
                                                environments.find(e => e.id === activeEnvId)!.variables, 
                                                (newVars) => {
                                                    // Type casting needed because the setState callback structure
                                                    const updatedVars = typeof newVars === 'function' ? newVars(environments.find(e => e.id === activeEnvId)!.variables as KeyValue[]) : newVars;
                                                    const newEnvs = environments.map(env => env.id === activeEnvId ? { ...env, variables: updatedVars as EnvironmentVariable[] } : env);
                                                    saveEnvironments(newEnvs);
                                                }, 
                                                'Variable (e.g. base_url)', 
                                                'Value'
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showHelp && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={() => setShowHelp(false)}>
                    <div className="bg-[#0f172a] border border-indigo-500/30 rounded-2xl p-6 max-w-lg w-full shadow-[0_0_50px_rgba(99,102,241,0.15)] relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowHelp(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors bg-white/5 rounded-full p-1.5 hover:bg-red-500/20">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 font-display">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-indigo-400"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                            របៀបប្រើប្រាស់មុខងារ API Tester
                        </h3>
                        <div className="space-y-4 text-sm text-gray-300 leading-relaxed font-sans max-h-[60vh] overflow-y-auto custom-scrollbar pr-2">
                            <p><strong className="text-indigo-400">API TESTER</strong> គឺជាឧបករណ៍សម្រាប់សាកល្បង API យ៉ាងងាយស្រួលដោយភ្ជាប់មកជាមួយមុខងារពិសេសៗ៖</p>
                            <ul className="list-disc pl-5 space-y-2 text-gray-400">
                                <li><b className="text-gray-200">Params & Headers:</b> បន្ថែម Query Parameters (?key=value) និង HTTP Headers (ឧ. Content-Type) ដោយស្វ័យប្រវត្តិ។</li>
                                <li><b className="text-gray-200">Request Body:</b> អាចបញ្ចូលទិន្នន័យជា JSON សម្រាប់ POST, PUT, PATCH។</li>
                                <li><b className="text-gray-200">Authentication:</b> គាំទ្រការផ្ទៀងផ្ទាត់ Bearer Token និង Basic Auth។</li>
                                <li><b className="text-gray-200">Response Metadata:</b> បង្ហាញ Status Code (200 OK), រយៈពេល (Response Time), និង Response Headers យ៉ាងច្បាស់លាស់។</li>
                                <li><b className="text-gray-200">History & Collections:</b> រក្សាទុកប្រវត្តិនៃការសាកល្បងដោយស្វ័យប្រវត្តិ និងអាច Save API ទុកសម្រាប់ប្រើថ្ងៃក្រោយបាន។</li>
                                <li><b className="text-gray-200">Code Snippets:</b> បម្លែង Request ទៅជាកូដ (cURL, Fetch, Axios) ដោយស្វ័យប្រវត្តិ។</li>
                            </ul>
                        </div>
                        <div className="mt-6 flex justify-end">
                            <button onClick={() => setShowHelp(false)} className="px-5 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-bold rounded-lg transition-colors shadow-lg">
                                យល់ព្រម
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center justify-between mb-4 px-2">
                <div className="flex items-center gap-3 flex-wrap">
                    <button 
                        onClick={() => setShowSidebar(!showSidebar)} 
                        className={`p-2 rounded-lg transition-colors ${showSidebar ? 'bg-indigo-500/20 text-indigo-400' : 'bg-[#1e1e1e] text-gray-400 hover:text-white'}`}
                        title="Toggle Sidebar"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" /></svg>
                    </button>
                    <h2 className="text-xl md:text-2xl font-display text-indigo-400 drop-shadow-[0_0_10px_rgba(99,102,241,0.3)] flex items-center gap-2">
                        API TESTER
                    </h2>
                    
                    <div className="ml-4 flex items-center bg-[#1e1e1e] border border-white/10 rounded-lg p-1">
                        <select 
                            value={activeEnvId}
                            onChange={(e) => setActiveEnvId(e.target.value)}
                            className="bg-transparent text-sm text-gray-300 font-medium px-2 py-1 outline-none border-none cursor-pointer max-w-[150px]"
                        >
                            {environments.map(env => (
                                <option key={env.id} value={env.id}>{env.name}</option>
                            ))}
                        </select>
                        <div className="w-px h-5 bg-white/10 mx-1"></div>
                        <button 
                            onClick={() => setShowEnvModal(true)}
                            className="p-1.5 text-gray-400 hover:text-indigo-400 rounded hover:bg-white/5 transition-colors"
                            title="Manage Environments"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>
                        </button>
                    </div>
                </div>
                <button onClick={() => setShowHelp(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 hover:text-indigo-300 border border-indigo-500/30 hover:border-indigo-500/50 rounded-full text-xs font-semibold transition-all shadow-[0_0_10px_rgba(99,102,241,0.1)]">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                    របៀបប្រើប្រាស់
                </button>
            </div>
            
            <div className="flex flex-1 overflow-hidden gap-4 h-full">
                {/* Sidebar - History & Collections */}
                {showSidebar && (
                    <div className="w-64 flex-shrink-0 bg-[#1e1e1e] border border-white/10 rounded-lg flex flex-col h-full shadow-lg overflow-hidden animate-in slide-in-from-left-4">
                        <div className="p-3 border-b border-white/10 bg-black/20 flex flex-col gap-2">
                            <span className="font-semibold text-gray-200 text-sm">Collections & History</span>
                            <div className="flex gap-2">
                                <button onClick={exportCollections} className="flex-1 bg-white/5 hover:bg-white/10 text-xs text-gray-300 py-1.5 rounded transition-colors" title="Export Collections as JSON">Export</button>
                                <label className="flex-1 bg-white/5 hover:bg-white/10 text-xs text-gray-300 py-1.5 rounded transition-colors text-center cursor-pointer" title="Import Collections JSON">
                                    Import
                                    <input type="file" accept=".json" onChange={importCollections} className="hidden" />
                                </label>
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-4">
                            {/* Saved Collections */}
                            {savedRequests.length > 0 && (
                                <div>
                                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">Saved</h4>
                                    <div className="space-y-1">
                                        {savedRequests.map(item => (
                                            <div key={item.id} onClick={() => loadHistoryItem(item)} className="group flex items-center justify-between p-2 hover:bg-white/5 rounded-md cursor-pointer transition-colors text-xs">
                                                <div className="flex flex-col overflow-hidden">
                                                    <span className="font-semibold text-indigo-400 truncate">{item.name}</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className={`font-mono font-bold ${item.method === 'GET' ? 'text-green-400' : item.method === 'POST' ? 'text-blue-400' : item.method === 'DELETE' ? 'text-red-400' : 'text-orange-400'}`}>{item.method}</span>
                                                        <span className="text-gray-400 truncate">{new URL(item.url).pathname}</span>
                                                    </div>
                                                </div>
                                                <button onClick={(e) => deleteHistoryItem(item.id, e)} className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 text-gray-500 transition-opacity">
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* History */}
                            <div>
                                <div className="flex items-center justify-between px-2 mb-2">
                                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">History</h4>
                                    {historyRequests.length > 0 && (
                                        <button onClick={clearHistory} className="text-[10px] text-gray-500 hover:text-red-400 transition-colors">Clear</button>
                                    )}
                                </div>
                                {historyRequests.length === 0 ? (
                                    <p className="text-xs text-gray-600 px-2 italic">No history yet</p>
                                ) : (
                                    <div className="space-y-1">
                                        {historyRequests.map(item => (
                                            <div key={item.id} onClick={() => loadHistoryItem(item)} className="group flex items-center justify-between p-2 hover:bg-white/5 rounded-md cursor-pointer transition-colors text-xs">
                                                <div className="flex flex-col overflow-hidden w-full pr-2">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className={`font-mono font-bold ${item.method === 'GET' ? 'text-green-400' : item.method === 'POST' ? 'text-blue-400' : item.method === 'DELETE' ? 'text-red-400' : 'text-orange-400'}`}>{item.method}</span>
                                                        <span className="text-gray-300 truncate">{item.url}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[10px] text-gray-500">
                                                        <span className={getStatusColor(item.status)}>{item.status}</span>
                                                        <span>•</span>
                                                        <span>{item.time}ms</span>
                                                        <span>•</span>
                                                        <span>{new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col gap-4 h-full min-w-0 overflow-y-auto custom-scrollbar">
                    {/* URL Bar */}
                    <div className="flex gap-2">
                        <select 
                            value={connectionType} 
                            onChange={(e) => setConnectionType(e.target.value as any)}
                            className="bg-[#1e1e1e] border border-white/10 rounded-lg px-2 py-3 text-sm text-gray-300 focus:border-indigo-500/50 outline-none"
                        >
                            <option value="http">HTTP</option>
                            <option value="ws">WebSocket</option>
                            <option value="sse">SSE</option>
                        </select>
                        {connectionType === 'http' && (
                            <select 
                                value={method} 
                                onChange={(e) => setMethod(e.target.value)}
                                className="bg-[#1e1e1e] border border-white/10 rounded-lg px-3 py-3 text-sm text-white focus:border-indigo-500/50 outline-none font-bold min-w-[90px]"
                            >
                                <option value="GET">GET</option>
                                <option value="POST">POST</option>
                                <option value="PUT">PUT</option>
                                <option value="PATCH">PATCH</option>
                                <option value="DELETE">DELETE</option>
                            </select>
                        )}
                        <input 
                            type="text" 
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder={connectionType === 'ws' ? "wss://..." : "https://..."}
                            className="flex-1 bg-[#1e1e1e] border border-white/10 rounded-lg px-4 py-3 text-sm font-mono text-gray-300 focus:border-indigo-500/50 outline-none"
                        />
                        <button 
                            onClick={handleFetch}
                            disabled={!url.trim() || (isFetching && connectionType === 'http')}
                            className={`px-6 py-3 ${isConnected ? 'bg-red-600 hover:bg-red-500 shadow-red-500/20' : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20'} text-white border border-white/10 rounded-lg transition-colors disabled:opacity-50 font-bold whitespace-nowrap shadow-lg`}
                        >
                            {connectionType === 'http' ? (isFetching ? 'Sending...' : 'Send') : (isConnected ? 'Disconnect' : (isFetching ? 'Connecting...' : 'Connect'))}
                        </button>
                        {responseStatus !== null && connectionType === 'http' && (
                            <button onClick={() => saveRequest(history[0])} className="px-3 py-3 bg-[#1e1e1e] hover:bg-white/5 text-indigo-400 border border-white/10 rounded-lg transition-colors shadow-lg" title="Save to Collections">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" /></svg>
                            </button>
                        )}
                    </div>

                    <div className="flex flex-col lg:flex-row gap-4 flex-1 overflow-hidden min-h-[400px]">
                        {/* Left Configuration Pane */}
                        <div className="w-full lg:w-1/2 flex flex-col bg-[#1e1e1e] border border-white/10 rounded-lg overflow-hidden shadow-lg">
                            <div className="flex border-b border-white/10 bg-black/40 overflow-x-auto custom-scrollbar">
                                <button onClick={() => setActiveTab('params')} className={`flex-1 min-w-[80px] py-3 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeTab === 'params' ? 'text-indigo-400 border-indigo-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Params</button>
                                <button onClick={() => setActiveTab('headers')} className={`flex-1 min-w-[80px] py-3 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeTab === 'headers' ? 'text-indigo-400 border-indigo-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Headers</button>
                                <button onClick={() => setActiveTab('body')} className={`flex-1 min-w-[80px] py-3 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeTab === 'body' ? 'text-indigo-400 border-indigo-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Body</button>
                                <button onClick={() => setActiveTab('auth')} className={`flex-1 min-w-[80px] py-3 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeTab === 'auth' ? 'text-indigo-400 border-indigo-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Auth</button>
                                <button onClick={() => setActiveTab('code')} className={`flex-1 min-w-[80px] py-3 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeTab === 'code' ? 'text-indigo-400 border-indigo-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Code</button>
                            </div>
                            
                            <div className="flex-1 p-3 md:p-4 overflow-y-auto custom-scrollbar">
                                {activeTab === 'params' && (
                                    <div className="flex flex-col gap-2">
                                        <p className="text-xs text-gray-500 mb-2">Query Parameters / ប៉ារ៉ាម៉ែត្រ Query</p>
                                        {renderKeyValueTable(params, setParams, 'Key (e.g. page)', 'Value (e.g. 1)')}
                                        <p className="text-[10px] text-gray-500 mt-2 italic">Parameters will be appended to the URL automatically.</p>
                                    </div>
                                )}

                                {activeTab === 'headers' && (
                                    <div className="flex flex-col gap-2">
                                        <p className="text-xs text-gray-500 mb-2">Custom HTTP Headers / កំណត់ Headers</p>
                                        {renderKeyValueTable(headers, setHeaders, 'Key (e.g. Content-Type)', 'Value')}
                                    </div>
                                )}

                                {activeTab === 'body' && (
                                    <div className="h-full flex flex-col">
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="flex gap-2 items-center">
                                                <select 
                                                    value={bodyType} 
                                                    onChange={e => setBodyType(e.target.value as any)}
                                                    className="bg-black/20 border border-white/5 rounded px-2 py-1 text-xs text-gray-300 focus:border-indigo-500/50 outline-none"
                                                >
                                                    <option value="raw">Raw (JSON, Text)</option>
                                                    <option value="form-data">form-data</option>
                                                    <option value="x-www-form-urlencoded">x-www-form-urlencoded</option>
                                                    <option value="graphql">GraphQL</option>
                                                </select>
                                            </div>
                                            {bodyType === 'raw' && (
                                                <button 
                                                    onClick={() => {
                                                        try {
                                                            const parsed = JSON.parse(requestBody);
                                                            setRequestBody(JSON.stringify(parsed, null, 2));
                                                        } catch (e) {
                                                            alert("Invalid JSON format");
                                                        }
                                                    }}
                                                    className="px-2 py-1 bg-white/5 hover:bg-white/10 text-gray-300 rounded text-xs transition-colors"
                                                >
                                                    Format JSON
                                                </button>
                                            )}
                                        </div>
                                        
                                        {bodyType === 'raw' ? (
                                            <div className="flex-1 rounded-md overflow-hidden border border-white/5 bg-[#1e1e1e]">
                                                <Editor
                                                    height="100%"
                                                    defaultLanguage="json"
                                                    theme="vs-dark"
                                                    value={requestBody}
                                                    onChange={(val) => setRequestBody(val || '')}
                                                    options={{
                                                        minimap: { enabled: false },
                                                        fontSize: 13,
                                                        formatOnPaste: true,
                                                        scrollBeyondLastLine: false,
                                                        wordWrap: 'on'
                                                    }}
                                                />
                                            </div>
                                        ) : bodyType === 'graphql' ? (
                                            <div className="flex-1 flex flex-col gap-2 h-full">
                                                <div className="flex-1 rounded-md overflow-hidden border border-white/5 bg-[#1e1e1e]">
                                                    <div className="text-xs text-gray-500 bg-black/40 px-2 py-1 border-b border-white/5">Query</div>
                                                    <Editor
                                                        height="calc(100% - 24px)"
                                                        defaultLanguage="graphql"
                                                        theme="vs-dark"
                                                        value={graphqlQuery}
                                                        onChange={(val) => setGraphqlQuery(val || '')}
                                                        options={{
                                                            minimap: { enabled: false },
                                                            fontSize: 13,
                                                            scrollBeyondLastLine: false,
                                                        }}
                                                    />
                                                </div>
                                                <div className="h-1/3 min-h-[100px] rounded-md overflow-hidden border border-white/5 bg-[#1e1e1e]">
                                                    <div className="text-xs text-gray-500 bg-black/40 px-2 py-1 border-b border-white/5 flex justify-between">
                                                        <span>Variables</span>
                                                        <button 
                                                            onClick={() => {
                                                                try {
                                                                    const parsed = JSON.parse(graphqlVariables);
                                                                    setGraphqlVariables(JSON.stringify(parsed, null, 2));
                                                                } catch (e) { }
                                                            }}
                                                            className="text-[10px] hover:text-indigo-400"
                                                        >
                                                            Format
                                                        </button>
                                                    </div>
                                                    <Editor
                                                        height="calc(100% - 24px)"
                                                        defaultLanguage="json"
                                                        theme="vs-dark"
                                                        value={graphqlVariables}
                                                        onChange={(val) => setGraphqlVariables(val || '')}
                                                        options={{
                                                            minimap: { enabled: false },
                                                            fontSize: 13,
                                                            scrollBeyondLastLine: false,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        ) : bodyType === 'form-data' ? (
                                            renderFormDataTable()
                                        ) : (
                                            renderKeyValueTable(urlEncodedParams, setUrlEncodedParams, 'Key', 'Value')
                                        )}
                                    </div>
                                )}
                                
                                {activeTab === 'auth' && (
                                    <div className="flex flex-col gap-5">
                                        <div>
                                            <p className="text-xs text-gray-500 mb-2">Authentication Type / ការផ្ទៀងផ្ទាត់សិទ្ធិ</p>
                                            <select 
                                                value={authType} 
                                                onChange={e => setAuthType(e.target.value as any)}
                                                className="w-full bg-black/20 border border-white/5 rounded-lg px-4 py-2 text-sm text-gray-300 focus:border-indigo-500/50 outline-none"
                                            >
                                                <option value="none">No Auth</option>
                                                <option value="bearer">Bearer Token</option>
                                                <option value="basic">Basic Auth</option>
                                            </select>
                                        </div>
                                        
                                        {authType === 'bearer' && (
                                            <div className="flex flex-col gap-2 animate-in fade-in">
                                                <label className="text-xs text-gray-400">Token</label>
                                                <input 
                                                    type="text" 
                                                    placeholder="e.g. eyJhbGciOiJIUzI1..." 
                                                    value={authBearerToken} 
                                                    onChange={e => setAuthBearerToken(e.target.value)}
                                                    className="w-full bg-black/20 border border-white/5 rounded-lg px-4 py-2.5 text-sm text-gray-300 focus:border-indigo-500/50 outline-none font-mono"
                                                />
                                                <p className="text-[10px] text-gray-500">The token will be sent in the 'Authorization' header as 'Bearer &lt;token&gt;'.</p>
                                            </div>
                                        )}
                                        
                                        {authType === 'basic' && (
                                            <div className="flex flex-col gap-4 animate-in fade-in">
                                                <div className="flex flex-col gap-2">
                                                    <label className="text-xs text-gray-400">Username</label>
                                                    <input 
                                                        type="text" 
                                                        placeholder="Username"
                                                        value={authBasicUser} 
                                                        onChange={e => setAuthBasicUser(e.target.value)}
                                                        className="w-full bg-black/20 border border-white/5 rounded-lg px-4 py-2.5 text-sm text-gray-300 focus:border-indigo-500/50 outline-none"
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <label className="text-xs text-gray-400">Password</label>
                                                    <input 
                                                        type="password" 
                                                        placeholder="Password"
                                                        value={authBasicPass} 
                                                        onChange={e => setAuthBasicPass(e.target.value)}
                                                        className="w-full bg-black/20 border border-white/5 rounded-lg px-4 py-2.5 text-sm text-gray-300 focus:border-indigo-500/50 outline-none"
                                                    />
                                                </div>
                                                <p className="text-[10px] text-gray-500">The credentials will be base64 encoded and sent in the 'Authorization' header.</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                                
                                {activeTab === 'code' && (
                                    <div className="h-full flex flex-col">
                                        <div className="flex justify-between items-center mb-2">
                                            <p className="text-xs text-gray-500">Code Snippets / កូដគំរូ</p>
                                            <select 
                                                value={codeLang} 
                                                onChange={e => setCodeLang(e.target.value as any)}
                                                className="bg-black/20 border border-white/5 rounded px-2 py-1 text-xs text-gray-300 focus:border-indigo-500/50 outline-none"
                                            >
                                                <option value="fetch">JavaScript (Fetch)</option>
                                                <option value="axios">JavaScript (Axios)</option>
                                                <option value="python">Python (Requests)</option>
                                                <option value="curl">cURL</option>
                                            </select>
                                        </div>
                                        <div className="relative flex-1 flex flex-col bg-black/30 rounded-md border border-white/5 overflow-hidden min-h-[250px]">
                                            <button 
                                                onClick={() => navigator.clipboard.writeText(buildCodeSnippet())}
                                                className="absolute top-2 right-2 p-1.5 bg-white/10 hover:bg-white/20 text-gray-300 rounded transition-colors text-xs flex items-center gap-1"
                                                title="Copy to clipboard"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75" /></svg>
                                                Copy
                                            </button>
                                            <pre className="flex-1 text-xs font-mono text-blue-300 p-3 overflow-y-auto custom-scrollbar whitespace-pre-wrap">{buildCodeSnippet()}</pre>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right Response Pane */}
                        {connectionType === 'http' ? (
                            <div className="w-full lg:w-1/2 flex flex-col bg-[#1e1e1e] border border-white/10 rounded-lg overflow-hidden shadow-lg">
                                <div className="bg-black/40 border-b border-white/10 flex flex-col">
                                    <div className="flex justify-between items-center px-4 py-2 bg-black/20 border-b border-white/5">
                                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Response</span>
                                        {responseStatus !== null && (
                                            <div className="flex gap-4 text-xs font-mono font-bold items-center">
                                                <span className="flex items-center gap-1">
                                                    Status: <span className={getStatusColor(responseStatus)}>{responseStatus} {responseStatusText}</span>
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    Time: <span className="text-indigo-400">{responseTime}ms</span>
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex">
                                        <button onClick={() => setActiveResTab('body')} className={`px-4 py-2 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeResTab === 'body' ? 'text-green-400 border-green-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Body</button>
                                        <button onClick={() => setActiveResTab('headers')} className={`px-4 py-2 text-xs md:text-sm font-medium border-b-2 transition-colors ${activeResTab === 'headers' ? 'text-green-400 border-green-500 bg-white/5' : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-white/5'}`}>Headers</button>
                                    </div>
                                </div>
                                
                                <div className="flex-1 p-4 overflow-y-auto custom-scrollbar bg-black/10">
                                    {isFetching ? (
                                        <div className="h-full flex flex-col items-center justify-center text-indigo-400 gap-3">
                                            <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
                                            <p className="text-sm font-medium animate-pulse">Sending Request...</p>
                                        </div>
                                    ) : responseStatus !== null ? (
                                        activeResTab === 'body' ? (
                                            <div className="h-full rounded-md overflow-hidden border border-white/5 bg-[#1e1e1e]">
                                                <Editor
                                                    height="100%"
                                                    defaultLanguage={responseBody.trim().startsWith('{') || responseBody.trim().startsWith('[') ? "json" : "html"}
                                                    theme="vs-dark"
                                                    value={responseBody}
                                                    options={{
                                                        readOnly: true,
                                                        minimap: { enabled: false },
                                                        fontSize: 13,
                                                        scrollBeyondLastLine: false,
                                                        wordWrap: 'on'
                                                    }}
                                                />
                                            </div>
                                        ) : (
                                            <div className="flex flex-col gap-1">
                                                {responseHeaders.length > 0 ? responseHeaders.map((h, i) => (
                                                    <div key={i} className="flex gap-2 text-xs font-mono border-b border-white/5 pb-1 mb-1">
                                                        <span className="text-gray-400 font-semibold w-1/3 truncate">{h.key}:</span>
                                                        <span className="text-green-400 w-2/3 break-all">{h.value}</span>
                                                    </div>
                                                )) : (
                                                    <p className="text-xs text-gray-500 italic">No headers found.</p>
                                                )}
                                            </div>
                                        )
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-gray-500 text-center opacity-50">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-16 h-16 mb-4 text-indigo-400/50">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 9.75 16.5 12l-2.25 2.25m-4.5 0L7.5 12l2.25-2.25M6 20.25h12A2.25 2.25 0 0 0 20.25 18V6A2.25 2.25 0 0 0 18 3.75H6A2.25 2.25 0 0 0 3.75 6v12A2.25 2.25 0 0 0 6 20.25Z" />
                                            </svg>
                                            <p className="text-sm">Response data and headers will appear here</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="w-full lg:w-1/2 flex flex-col bg-[#1e1e1e] border border-white/10 rounded-lg overflow-hidden shadow-lg">
                                <div className="bg-black/40 border-b border-white/10 px-4 py-2 flex justify-between items-center">
                                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{connectionType === 'ws' ? 'WebSocket' : 'Server-Sent Events'} Log</span>
                                    <span className={`text-xs font-bold ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
                                        {isConnected ? 'CONNECTED' : 'DISCONNECTED'}
                                    </span>
                                </div>
                                <div className="flex-1 p-4 overflow-y-auto custom-scrollbar flex flex-col gap-2 font-mono text-xs bg-black/10">
                                    {wsMessages.length === 0 ? (
                                        <div className="text-center text-gray-500 italic mt-10">No messages yet. Connect to a server.</div>
                                    ) : (
                                        wsMessages.map((msg, i) => (
                                            <div key={i} className={`p-2 rounded border ${msg.type === 'sent' ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-200 self-end ml-10' : msg.type === 'received' ? 'bg-green-500/10 border-green-500/20 text-green-200 self-start mr-10' : msg.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400 self-center' : 'bg-gray-500/10 border-gray-500/20 text-gray-400 self-center'}`}>
                                                <div className="text-[9px] opacity-50 mb-1">{new Date(msg.timestamp).toLocaleTimeString()} - {msg.type.toUpperCase()}</div>
                                                <div className="break-all whitespace-pre-wrap">{msg.data}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                                {connectionType === 'ws' && isConnected && (
                                    <div className="p-2 bg-black/20 border-t border-white/5 flex gap-2">
                                        <input
                                            type="text"
                                            value={wsInput}
                                            onChange={(e) => setWsInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleWsSend()}
                                            placeholder="Type message to send..."
                                            className="flex-1 bg-black/40 border border-white/10 rounded px-3 py-2 text-sm text-gray-300 outline-none focus:border-indigo-500/50"
                                        />
                                        <button
                                            onClick={handleWsSend}
                                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold text-sm transition-colors"
                                        >
                                            Send
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
