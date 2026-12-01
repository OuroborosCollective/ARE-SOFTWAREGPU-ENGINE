"""Independent kernel prerequisite for named Unix listener integration tests."""
import errno
import os
import socket


def allocation_error():
    """Only classify refusal of socket() itself. All bind and application failures are tested."""
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM):
            return None
    except OSError as exc:
        if exc.errno not in (errno.EACCES, errno.EPERM, errno.EAFNOSUPPORT, errno.EPROTONOSUPPORT):
            raise
        return exc.errno


def require_listener(case):
    code = allocation_error()
    if code is None:
        return
    message = f"host refused socket(AF_UNIX, SOCK_STREAM): {errno.errorcode[code]}"
    if os.environ.get("ARE_REQUIRE_UNIX_LISTENER") == "1":
        case.fail(message)
    case.skipTest(message)
