import SwiftUI
import WebKit

@main
struct AgentInbox: App {
    private let webView = WKWebView()

    var body: some Scene {
        Window("Agent Inbox", id: "inbox") {
            InboxView(webView: webView)
                .frame(minWidth: 400, minHeight: 480)
        }
        .defaultSize(width: 1280, height: 800)
        .commands {
            CommandGroup(after: .toolbar) {
                Button("Reload Inbox") { webView.reload() }
                    .keyboardShortcut("r")
            }
        }
    }
}

struct InboxView: NSViewRepresentable {
    let webView: WKWebView

    func makeCoordinator() -> Navigation { Navigation() }

    func makeNSView(context: Context) -> WKWebView {
        let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")!
        webView.navigationDelegate = context.coordinator
        webView.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
        return webView
    }

    func updateNSView(_ view: WKWebView, context: Context) {}

    final class Navigation: NSObject, WKNavigationDelegate {
        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            decisionHandler(action.request.url?.isFileURL == true ? .allow : .cancel)
        }

        func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
            view.reload()
        }

        func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
            guard CommandLine.arguments.contains("--verify") else { return }
            view.callAsyncJavaScript("""
                for (let i = 0; i < 60; i++) {
                    const counts = [...document.querySelectorAll('nav[aria-label="Folders"] .count')];
                    if (document.title === 'Agent Inbox' &&
                        document.querySelector('.brand')?.textContent.trim() === 'Agent Inbox' &&
                        document.querySelector('.sync .online') &&
                        document.querySelector('.brand img')?.naturalWidth &&
                        document.styleSheets.length && counts.length === 3 &&
                        counts.every(el => el.textContent.length)) {
                        return counts.map(el => el.textContent).join(", ");
                    }
                    await new Promise(resolve => setTimeout(resolve, 250));
                }
                return null;
                """, arguments: [:], in: nil, in: .page) { result in
                guard case let .success(counts as String) = result else {
                    print("Could not verify Agent Inbox branding and live folders in WebKit.")
                    exit(1)
                }
                print("Agent Inbox verified (Inbox, Notepad, Completed): \(counts)")
                exit(0)
            }
        }
    }
}
