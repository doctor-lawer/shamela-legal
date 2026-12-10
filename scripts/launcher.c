#define WIN32_LEAN_AND_MEAN
#define UNICODE
#define _UNICODE

#include <windows.h>
#include <winsock2.h>
#include <ws2tcpip.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

#include "embedded_assets.h"

static WCHAR g_appDir[MAX_PATH];
static int g_port = 8765;
static volatile BOOL g_running = TRUE;

// URL Decode in-place
static void url_decode(char *dst, const char *src) {
    char a, b;
    while (*src) {
        if ((*src == '%') &&
            ((a = src[1]) && (b = src[2])) &&
            (isxdigit((unsigned char)a) && isxdigit((unsigned char)b))) {
            if (a >= 'a') a -= 'a' - 'A';
            if (a >= 'A') a -= ('A' - 10);
            else a -= '0';
            if (b >= 'a') b -= 'a' - 'A';
            if (b >= 'A') b -= ('A' - 10);
            else b -= '0';
            *dst++ = (char)(16 * a + b);
            src += 3;
        } else if (*src == '+') {
            *dst++ = ' ';
            src++;
        } else {
            *dst++ = *src++;
        }
    }
    *dst = '\0';
}

static const char* get_mime_type(const WCHAR *path) {
    const WCHAR *ext = wcsrchr(path, L'.');
    if (!ext) return "application/octet-stream";
    if (_wcsicmp(ext, L".html") == 0 || _wcsicmp(ext, L".htm") == 0) return "text/html; charset=utf-8";
    if (_wcsicmp(ext, L".js") == 0 || _wcsicmp(ext, L".mjs") == 0) return "application/javascript; charset=utf-8";
    if (_wcsicmp(ext, L".css") == 0) return "text/css; charset=utf-8";
    if (_wcsicmp(ext, L".json") == 0) return "application/json; charset=utf-8";
    if (_wcsicmp(ext, L".webmanifest") == 0) return "application/manifest+json; charset=utf-8";
    if (_wcsicmp(ext, L".svg") == 0) return "image/svg+xml";
    if (_wcsicmp(ext, L".png") == 0) return "image/png";
    if (_wcsicmp(ext, L".jpg") == 0 || _wcsicmp(ext, L".jpeg") == 0) return "image/jpeg";
    if (_wcsicmp(ext, L".ico") == 0) return "image/x-icon";
    if (_wcsicmp(ext, L".woff2") == 0) return "font/woff2";
    if (_wcsicmp(ext, L".woff") == 0) return "font/woff";
    if (_wcsicmp(ext, L".ttf") == 0) return "font/ttf";
    if (_wcsicmp(ext, L".pdf") == 0) return "application/pdf";
    return "application/octet-stream";
}

// Search for an embedded file by web path
static const EmbeddedFile* find_embedded_file(const char *path) {
    if (!path || path[0] == '\0') return NULL;
    
    char normPath[1024];
    if (path[0] != '/') {
        snprintf(normPath, sizeof(normPath), "/%s", path);
    } else {
        snprintf(normPath, sizeof(normPath), "%s", path);
    }

    for (size_t i = 0; i < g_embeddedFileCount; i++) {
        if (strcmp(g_embeddedFiles[i].path, normPath) == 0) {
            return &g_embeddedFiles[i];
        }
    }
    return NULL;
}

static void send_embedded_file(SOCKET client, const EmbeddedFile *f) {
    char header[512];
    int headerLen = sprintf(header,
        "HTTP/1.1 200 OK\r\n"
        "Content-Type: %s\r\n"
        "Content-Length: %zu\r\n"
        "Connection: close\r\n"
        "Access-Control-Allow-Origin: *\r\n"
        "Cache-Control: no-cache\r\n\r\n",
        f->mime, f->size);

    send(client, header, headerLen, 0);

    const unsigned char *ptr = f->data;
    size_t remaining = f->size;
    while (remaining > 0) {
        int toSend = (remaining > 65536) ? 65536 : (int)remaining;
        int sent = send(client, (const char*)ptr, toSend, 0);
        if (sent <= 0) break;
        ptr += sent;
        remaining -= (size_t)sent;
    }
}

static int serve_disk_file_if_exists(SOCKET client, const WCHAR *filePath) {
    HANDLE hFile = CreateFileW(filePath, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (hFile == INVALID_HANDLE_VALUE) {
        return 0; // Not found on disk
    }

    LARGE_INTEGER size;
    if (!GetFileSizeEx(hFile, &size)) {
        CloseHandle(hFile);
        return 0;
    }

    const char *mime = get_mime_type(filePath);
    char header[512];
    int headerLen = sprintf(header,
        "HTTP/1.1 200 OK\r\n"
        "Content-Type: %s\r\n"
        "Content-Length: %lld\r\n"
        "Connection: close\r\n"
        "Access-Control-Allow-Origin: *\r\n"
        "Cache-Control: no-cache\r\n\r\n",
        mime, (long long)size.QuadPart);

    send(client, header, headerLen, 0);

    char buf[16384];
    DWORD bytesRead;
    while (ReadFile(hFile, buf, sizeof(buf), &bytesRead, NULL) && bytesRead > 0) {
        send(client, buf, (int)bytesRead, 0);
    }
    CloseHandle(hFile);
    return 1;
}

static const char* find_header_ci(const char *headers, size_t headersLen, const char *name) {
    size_t nameLen = strlen(name);
    for (size_t i = 0; i + nameLen <= headersLen; i++) {
        if ((i == 0 || headers[i - 1] == '\n') && _strnicmp(headers + i, name, nameLen) == 0) {
            return headers + i + nameLen;
        }
    }
    return NULL;
}

// Client HTTP Thread Handler
static DWORD WINAPI ClientThread(LPVOID lpParam) {
    SOCKET client = (SOCKET)(uintptr_t)lpParam;
    
    // Dynamically sized read buffer for handling large POST bodies
    size_t bufCap = 65536;
    char *req = (char*)malloc(bufCap);
    if (!req) {
        closesocket(client);
        return 0;
    }

    size_t totalRead = 0;
    long long expectedContentLength = -1;
    long long headerOffset = -1;

    while (1) {
        if (totalRead + 8192 >= bufCap) {
            size_t newCap = bufCap * 2;
            char *newReq = (char*)realloc(req, newCap);
            if (!newReq) break;
            req = newReq;
            bufCap = newCap;
        }

        int r = recv(client, req + totalRead, (int)(bufCap - 1 - totalRead), 0);
        if (r <= 0) break;
        totalRead += (size_t)r;
        req[totalRead] = '\0';

        if (headerOffset < 0) {
            char *hend = strstr(req, "\r\n\r\n");
            if (hend) {
                headerOffset = (long long)(hend - req) + 4;
                const char *cl = find_header_ci(req, (size_t)(hend - req), "Content-Length:");
                if (cl) {
                    expectedContentLength = _atoi64(cl);
                }
            }
        }

        if (headerOffset >= 0) {
            long long bodyLength = (long long)totalRead - headerOffset;
            if (expectedContentLength < 0 || bodyLength >= expectedContentLength) {
                break;
            }
        }
    }

    if (totalRead == 0) {
        free(req);
        closesocket(client);
        return 0;
    }

    char method[16], rawPath[2048];
    method[0] = '\0';
    rawPath[0] = '\0';
    sscanf(req, "%15s %2047s", method, rawPath);

    // OPTIONS preflight
    if (strcmp(method, "OPTIONS") == 0) {
        const char *optResp = 
            "HTTP/1.1 204 No Content\r\n"
            "Access-Control-Allow-Origin: *\r\n"
            "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
            "Access-Control-Allow-Headers: Content-Type\r\n"
            "Content-Length: 0\r\n\r\n";
        send(client, optResp, (int)strlen(optResp), 0);
        free(req);
        closesocket(client);
        return 0;
    }

    char *q = strchr(rawPath, '?');
    if (q) *q = '\0';

    char cleanPath[2048];
    url_decode(cleanPath, rawPath);

    // API Endpoint: /api/user_books (Permanent Hard Drive Persistence)
    if (strcmp(cleanPath, "/api/user_books") == 0) {
        WCHAR filePath[MAX_PATH];
        wsprintfW(filePath, L"%ls\\shamela_user_books.json", g_appDir);

        if (strcmp(method, "GET") == 0) {
            if (!serve_disk_file_if_exists(client, filePath)) {
                const char *emptyResp = 
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: application/json; charset=utf-8\r\n"
                    "Content-Length: 2\r\n"
                    "Access-Control-Allow-Origin: *\r\n"
                    "Connection: close\r\n\r\n[]";
                send(client, emptyResp, (int)strlen(emptyResp), 0);
            }
        } else if (strcmp(method, "POST") == 0 && headerOffset >= 0) {
            char *body = req + headerOffset;
            size_t bodyLen = totalRead - (size_t)headerOffset;
            if (expectedContentLength >= 0 && (size_t)expectedContentLength < bodyLen) {
                bodyLen = (size_t)expectedContentLength;
            }
            if (bodyLen > 0 && (body[0] == '[' || body[0] == '{')) {
                HANDLE hOut = CreateFileW(filePath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
                if (hOut != INVALID_HANDLE_VALUE) {
                    size_t offset = 0;
                    while (offset < bodyLen) {
                        DWORD chunk = (bodyLen - offset > 65536) ? 65536 : (DWORD)(bodyLen - offset);
                        DWORD written = 0;
                        if (!WriteFile(hOut, body + offset, chunk, &written, NULL) || written == 0) break;
                        offset += written;
                    }
                    CloseHandle(hOut);
                }
            }
            const char *okResp = 
                "HTTP/1.1 200 OK\r\n"
                "Content-Type: application/json; charset=utf-8\r\n"
                "Content-Length: 16\r\n"
                "Access-Control-Allow-Origin: *\r\n"
                "Connection: close\r\n\r\n{\"success\":true}";
            send(client, okResp, (int)strlen(okResp), 0);
        }
        free(req);
        closesocket(client);
        return 0;
    }

    // API Endpoint: /api/user_branches
    if (strcmp(cleanPath, "/api/user_branches") == 0) {
        WCHAR filePath[MAX_PATH];
        wsprintfW(filePath, L"%ls\\shamela_user_branches.json", g_appDir);

        if (strcmp(method, "GET") == 0) {
            if (!serve_disk_file_if_exists(client, filePath)) {
                const char *emptyResp = 
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: application/json; charset=utf-8\r\n"
                    "Content-Length: 2\r\n"
                    "Access-Control-Allow-Origin: *\r\n"
                    "Connection: close\r\n\r\n[]";
                send(client, emptyResp, (int)strlen(emptyResp), 0);
            }
        } else if (strcmp(method, "POST") == 0 && headerOffset >= 0) {
            char *body = req + headerOffset;
            size_t bodyLen = totalRead - (size_t)headerOffset;
            if (expectedContentLength >= 0 && (size_t)expectedContentLength < bodyLen) {
                bodyLen = (size_t)expectedContentLength;
            }
            if (bodyLen > 0 && (body[0] == '[' || body[0] == '{')) {
                HANDLE hOut = CreateFileW(filePath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
                if (hOut != INVALID_HANDLE_VALUE) {
                    DWORD written = 0;
                    WriteFile(hOut, body, (DWORD)bodyLen, &written, NULL);
                    CloseHandle(hOut);
                }
            }
            const char *okResp = 
                "HTTP/1.1 200 OK\r\n"
                "Content-Type: application/json; charset=utf-8\r\n"
                "Content-Length: 16\r\n"
                "Access-Control-Allow-Origin: *\r\n"
                "Connection: close\r\n\r\n{\"success\":true}";
            send(client, okResp, (int)strlen(okResp), 0);
        }
        free(req);
        closesocket(client);
        return 0;
    }

    // API Endpoint: /api/user_agenda (Permanent Hard Drive Persistence for Judicial Agenda)
    if (strcmp(cleanPath, "/api/user_agenda") == 0) {
        WCHAR filePath[MAX_PATH];
        wsprintfW(filePath, L"%ls\\shamela_user_agenda.json", g_appDir);

        if (strcmp(method, "GET") == 0) {
            if (!serve_disk_file_if_exists(client, filePath)) {
                const char *emptyResp =
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: application/json; charset=utf-8\r\n"
                    "Content-Length: 4\r\n"
                    "Access-Control-Allow-Origin: *\r\n"
                    "Connection: close\r\n\r\nnull";
                send(client, emptyResp, (int)strlen(emptyResp), 0);
            }
        } else if (strcmp(method, "POST") == 0 && headerOffset >= 0) {
            char *body = req + headerOffset;
            size_t bodyLen = totalRead - (size_t)headerOffset;
            if (expectedContentLength >= 0 && (size_t)expectedContentLength < bodyLen) {
                bodyLen = (size_t)expectedContentLength;
            }
            if (bodyLen > 0 && (body[0] == '{' || body[0] == '[')) {
                HANDLE hOut = CreateFileW(filePath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
                if (hOut != INVALID_HANDLE_VALUE) {
                    DWORD written = 0;
                    WriteFile(hOut, body, (DWORD)bodyLen, &written, NULL);
                    CloseHandle(hOut);
                }
            }
            const char *okResp =
                "HTTP/1.1 200 OK\r\n"
                "Content-Type: application/json; charset=utf-8\r\n"
                "Content-Length: 16\r\n"
                "Access-Control-Allow-Origin: *\r\n"
                "Connection: close\r\n\r\n{\"success\":true}";
            send(client, okResp, (int)strlen(okResp), 0);
        }
        free(req);
        closesocket(client);
        return 0;
    }

    if (strcmp(method, "GET") != 0 && strcmp(method, "HEAD") != 0) {
        const char *resp = "HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n";
        send(client, resp, (int)strlen(resp), 0);
        free(req);
        closesocket(client);
        return 0;
    }

    if (strcmp(cleanPath, "/") == 0 || cleanPath[0] == '\0') {
        strcpy(cleanPath, "/index.html");
    }

    // Step 1: Check disk file in app directory
    WCHAR relPathW[2048];
    MultiByteToWideChar(CP_UTF8, 0, cleanPath, -1, relPathW, 2048);
    for (WCHAR *p = relPathW; *p; p++) {
        if (*p == L'/') *p = L'\\';
    }

    WCHAR fullPath[MAX_PATH];
    wsprintfW(fullPath, L"%ls%ls", g_appDir, relPathW);

    if (serve_disk_file_if_exists(client, fullPath)) {
        free(req);
        closesocket(client);
        return 0;
    }

    // Step 2: Check embedded assets in memory
    const EmbeddedFile *emb = find_embedded_file(cleanPath);
    if (emb) {
        send_embedded_file(client, emb);
        free(req);
        closesocket(client);
        return 0;
    }

    // Step 3: SPA Fallback - serve index.html
    wsprintfW(fullPath, L"%ls\\index.html", g_appDir);
    if (!serve_disk_file_if_exists(client, fullPath)) {
        const EmbeddedFile *indexEmb = find_embedded_file("/index.html");
        if (indexEmb) {
            send_embedded_file(client, indexEmb);
        } else {
            const char *resp = "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nContent-Type: text/plain\r\n\r\nNot Found";
            send(client, resp, (int)strlen(resp), 0);
        }
    }

    free(req);
    closesocket(client);
    return 0;
}

static DWORD WINAPI ServerThread(LPVOID lpParam) {
    SOCKET listenSocket = (SOCKET)(uintptr_t)lpParam;
    while (g_running) {
        SOCKET client = accept(listenSocket, NULL, NULL);
        if (client != INVALID_SOCKET) {
            HANDLE h = CreateThread(NULL, 0, ClientThread, (LPVOID)(uintptr_t)client, 0, NULL);
            if (h) CloseHandle(h);
        }
    }
    return 0;
}

// Launches browser and retrieves process handle for lifetime monitoring
static HANDLE try_launch_browser(const WCHAR *exePath, const WCHAR *targetUrl) {
    if (GetFileAttributesW(exePath) == INVALID_FILE_ATTRIBUTES) {
        return NULL;
    }
    WCHAR appArg[512];
    wsprintfW(appArg, L"--app=%ls", targetUrl);

    SHELLEXECUTEINFOW sei;
    memset(&sei, 0, sizeof(sei));
    sei.cbSize = sizeof(sei);
    sei.fMask = SEE_MASK_NOCLOSEPROCESS;
    sei.lpVerb = L"open";
    sei.lpFile = exePath;
    sei.lpParameters = appArg;
    sei.nShow = SW_SHOWNORMAL;

    if (ShellExecuteExW(&sei) && sei.hProcess) {
        return sei.hProcess;
    }

    // Retry with targetUrl directly
    sei.lpParameters = targetUrl;
    if (ShellExecuteExW(&sei) && sei.hProcess) {
        return sei.hProcess;
    }

    return NULL;
}

static HANDLE launch_browser(int port) {
    WCHAR targetUrl[256];
    wsprintfW(targetUrl, L"http://127.0.0.1:%d/", port);

    WCHAR localAppData[MAX_PATH];
    localAppData[0] = L'\0';
    GetEnvironmentVariableW(L"LOCALAPPDATA", localAppData, MAX_PATH);

    WCHAR pathBuf[MAX_PATH];
    HANDLE hProc = NULL;

    // 1. Try Microsoft Edge (Standard 64-bit and 32-bit paths)
    hProc = try_launch_browser(L"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", targetUrl);
    if (hProc) return hProc;

    hProc = try_launch_browser(L"C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe", targetUrl);
    if (hProc) return hProc;

    if (localAppData[0]) {
        wsprintfW(pathBuf, L"%ls\\Microsoft\\Edge\\Application\\msedge.exe", localAppData);
        hProc = try_launch_browser(pathBuf, targetUrl);
        if (hProc) return hProc;
    }

    // 2. Try Google Chrome
    hProc = try_launch_browser(L"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", targetUrl);
    if (hProc) return hProc;

    hProc = try_launch_browser(L"C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", targetUrl);
    if (hProc) return hProc;

    if (localAppData[0]) {
        wsprintfW(pathBuf, L"%ls\\Google\\Chrome\\Application\\chrome.exe", localAppData);
        hProc = try_launch_browser(pathBuf, targetUrl);
        if (hProc) return hProc;
    }

    // 3. Try Brave
    hProc = try_launch_browser(L"C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe", targetUrl);
    if (hProc) return hProc;

    // 4. Default Registered Browser
    SHELLEXECUTEINFOW sei;
    memset(&sei, 0, sizeof(sei));
    sei.cbSize = sizeof(sei);
    sei.fMask = SEE_MASK_NOCLOSEPROCESS;
    sei.lpVerb = L"open";
    sei.lpFile = targetUrl;
    sei.nShow = SW_SHOWNORMAL;
    if (ShellExecuteExW(&sei) && sei.hProcess) {
        return sei.hProcess;
    }

    // 5. Visual fallback message
    WCHAR msg[512];
    wsprintfW(msg,
        L"تم تشغيل خادم المكتبة القانونية الشاملة بنجاح!\n\n"
        L"الرابط:\n%ls\n\n"
        L"يرجى فتح الرابط أعلاه في متصفحك (Edge أو Chrome أو Firefox) لتصفح المكتبة بدون إنترنت.",
        targetUrl);
    MessageBoxW(NULL, msg, L"المكتبة القانونية الشاملة - المشغل المكتبي", MB_ICONINFORMATION | MB_OK);
    return NULL;
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, LPSTR lpCmdLine, int nCmdShow) {
    (void)hInstance;
    (void)hPrevInstance;
    (void)lpCmdLine;
    (void)nCmdShow;

    // Step 1: Single Instance Mutex
    // Ensures we NEVER spawn multiple background instances that change ports from 8765 -> 8766 -> 8767
    HANDLE hMutex = CreateMutexW(NULL, FALSE, L"Global\\ShamelaLegalSingleInstance");
    if (GetLastError() == ERROR_ALREADY_EXISTS) {
        // App is already running on port 8765!
        // Simply reopen/focus the browser window and cleanly terminate this launcher process
        launch_browser(8765);
        if (hMutex) CloseHandle(hMutex);
        return 0;
    }

    GetModuleFileNameW(NULL, g_appDir, MAX_PATH);
    WCHAR *lastSlash = wcsrchr(g_appDir, L'\\');
    if (lastSlash) *lastSlash = L'\0';

    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        MessageBoxW(NULL,
            L"تعذر تهيئة واجهة الشبكة المحلية (Winsock).\nيرجى فتح ملف index.html مباشرة.",
            L"المكتبة القانونية الشاملة", MB_ICONERROR | MB_OK);
        if (hMutex) CloseHandle(hMutex);
        return 1;
    }

    SOCKET listenSock = INVALID_SOCKET;
    struct sockaddr_in sin;
    memset(&sin, 0, sizeof(sin));
    sin.sin_family = AF_INET;
    sin.sin_addr.s_addr = inet_addr("127.0.0.1");

    // Bind strictly with SO_REUSEADDR
    for (int p = 8765; p <= 8770; p++) {
        SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
        if (s == INVALID_SOCKET) continue;

        int opt = 1;
        setsockopt(s, SOL_SOCKET, SO_REUSEADDR, (const char*)&opt, sizeof(opt));

        sin.sin_port = htons((u_short)p);
        if (bind(s, (struct sockaddr*)&sin, sizeof(sin)) == 0) {
            if (listen(s, SOMAXCONN) == 0) {
                listenSock = s;
                g_port = p;
                break;
            }
        }
        closesocket(s);
    }

    if (listenSock == INVALID_SOCKET) {
        MessageBoxW(NULL,
            L"تعذر حجز منفذ محلي (8765). يرجى التأكد من عدم تشغيل تطبيق آخر على نفس المنفذ.",
            L"المكتبة القانونية الشاملة", MB_ICONERROR | MB_OK);
        WSACleanup();
        if (hMutex) CloseHandle(hMutex);
        return 1;
    }

    HANDLE hServer = CreateThread(NULL, 0, ServerThread, (LPVOID)(uintptr_t)listenSock, 0, NULL);

    // Give server thread a moment to initialize
    Sleep(150);

    // Launch browser and obtain process handle
    DWORD launchTick = GetTickCount();
    HANDLE hBrowserProc = launch_browser(g_port);

    // Wait until user closes the application window.
    // Note: If Edge/Chrome was already open, the spawned process delegates the window and exits in <5s;
    // in that case keep the local server alive so disk persistence (/api/user_books) continues working.
    if (hBrowserProc) {
        WaitForSingleObject(hBrowserProc, INFINITE);
        CloseHandle(hBrowserProc);
        if ((GetTickCount() - launchTick) < 5000 && hServer) {
            WaitForSingleObject(hServer, INFINITE);
        }
    } else if (hServer) {
        WaitForSingleObject(hServer, INFINITE);
    }

    g_running = FALSE;
    closesocket(listenSock);
    if (hServer) CloseHandle(hServer);
    WSACleanup();
    if (hMutex) CloseHandle(hMutex);
    return 0;
}
