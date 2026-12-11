#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
梦境字卡 · 本地启动器（第 24 轮）
双击运行本文件，或在命令行执行： python serve.py
然后用浏览器打开： http://127.0.0.1:8080/wechat-page1-v7.html
"""
import http.server, socketserver, webbrowser, os, sys, threading

PORT = 8080
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # 关掉缓存，改完文件刷新即生效
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()
    def log_message(self, fmt, *args):
        pass

def open_browser():
    webbrowser.open('http://127.0.0.1:%d/wechat-page1-v7.html' % PORT)

if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    try:
        httpd = socketserver.TCPServer(('127.0.0.1', PORT), H)
    except OSError:
        PORT += 1
        httpd = socketserver.TCPServer(('127.0.0.1', PORT), H)
    print('=' * 46)
    print(' 梦境字卡 已启动')
    print(' http://127.0.0.1:%d/wechat-page1-v7.html' % PORT)
    print(' 关闭这个黑窗口 = 停止网站')
    print('=' * 46)
    threading.Timer(1.0, open_browser).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
