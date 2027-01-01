// md-bridge: launched by Claude Code, Claude Desktop or Codex as a stdio MCP server, on macOS.
// It only relays bytes between them and the running Mission Desk; all permission checks happen in
// the app. Other systems use src/mcp-bridge/bridge.ts, which does the same: keep the two in step.
// A program of its own, so the signed app needn't double as a Node runtime that any program could
// borrow (with its access to the keychain). Built by scripts/build-bridge.sh.
#include <errno.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

static int write_all(int fd, const char *buf, size_t len) {
  while (len > 0) {
    ssize_t n = write(fd, buf, len);
    if (n < 0 && errno == EINTR) continue;
    if (n <= 0) return -1;
    buf += n;
    len -= (size_t)n;
  }
  return 0;
}

/** Returns whether anything was copied. */
static int copy(int from, int to) {
  char buf[65536];
  int any = 0;
  for (;;) {
    ssize_t n = read(from, buf, sizeof buf);
    if (n < 0 && errno == EINTR) continue;
    if (n <= 0 || write_all(to, buf, (size_t)n) != 0) return any;
    any = 1;
  }
}

static void *from_client(void *arg) {
  int sock = *(int *)arg;
  copy(STDIN_FILENO, sock);
  shutdown(sock, SHUT_WR); // the client went away: Mission Desk closes the connection
  return NULL;
}

static int not_running(void) {
  fputs("Mission Desk is not running, or \"Allow Claude to connect\" is off (Mission Desk → Connect Claude…).\n", stderr);
  return 1;
}

int main(void) {
  signal(SIGPIPE, SIG_IGN);

  struct sockaddr_un addr;
  memset(&addr, 0, sizeof addr);
  addr.sun_family = AF_UNIX;
  const char *given = getenv("MISSIONDESK_SOCKET");
  const char *home = getenv("HOME");
  int len = given && *given
    ? snprintf(addr.sun_path, sizeof addr.sun_path, "%s", given)
    // Same default as bridgeDefaultSocket() in src/main/claude/server.ts.
    : snprintf(addr.sun_path, sizeof addr.sun_path, "%s/Library/Application Support/Mission Desk/claude.sock", home ? home : "");
  if (len < 0 || (size_t)len >= sizeof addr.sun_path) return not_running();

  int sock = socket(AF_UNIX, SOCK_STREAM, 0);
  if (sock < 0 || connect(sock, (struct sockaddr *)&addr, sizeof addr) != 0) return not_running();

  const char *token = getenv("MISSIONDESK_TOKEN");
  if (token && *token && (write_all(sock, token, strlen(token)) != 0 || write_all(sock, "\n", 1) != 0)) return not_running();

  pthread_t client;
  if (pthread_create(&client, NULL, from_client, &sock) != 0) return 1;
  if (copy(sock, STDOUT_FILENO)) return 0; // Mission Desk closed the connection
  // Not a word from it: the token is missing or old.
  fputs("Mission Desk closed the connection. Connect Claude again: Mission Desk → Connect Claude….\n", stderr);
  return 1;
}
