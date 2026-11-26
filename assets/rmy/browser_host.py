"""Window, canvas, input and timing services for RMY's browser worker."""
import json
import re
import time
from pathlib import Path
from types import SimpleNamespace

from js import rmySend, rmySleep

environment = {}
media_paths = set()
last_frames = {}
next_frame = 0


def send(kind, data):
    rmySend(kind, json.dumps(data, default=str))


def project_path(path):
    path = Path(path).resolve()
    if not path.is_relative_to("/elxa"):
        raise ValueError("Choose a file in the ElxaOS filesystem")
    return path


def media(path, kind):
    location = str(project_path(path))
    if location not in media_paths:
        raise ValueError(f"Missing {kind} file: {path.name}")
    return location


class Sound:
    def __init__(self, path):
        self.path = path

    def play(self):
        send("sound", self.path)


def sleep(milliseconds):
    rmySleep(milliseconds)


class Timer:
    def __init__(self, seconds, callback, timers):
        self.due = time.monotonic() + seconds
        self.callback = callback
        self.timers = timers

    def cancel(self):
        if self in self.timers:
            self.timers.remove(self)


class TclError(Exception):
    pass


class Widget:
    def __init__(self, parent=None, **style):
        self.bindings = {}
        self.visible = True
        self.style = style
        self.position = None

    def bind(self, name, fn, add=None):
        self.bindings[name] = fn

    def configure(self, **style):
        self.style.update(style)

    def place(self, **position):
        self.position = position
        self.visible = True

    def pack(self, **options):
        self.visible = True

    def pack_forget(self):
        self.visible = False

    place_forget = pack_forget


class Tk(Widget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.alive = True
        self.caption = "RMY"
        self.size = (640, 400)
        self.location = None
        self.opacity = 1
        self.frame = True
        self.close_enabled = True
        self.maximize = False

    def title(self, text):
        self.caption = text

    def geometry(self, value):
        match = re.fullmatch(r"(?:(\d+)x(\d+))?(?:([+-]\d+)([+-]\d+))?", value)
        if not match:
            raise ValueError(f"Invalid window geometry: {value}")
        width, height, x, y = match.groups()
        if width:
            self.size = (int(width), int(height))
        if x:
            self.location = (int(x), int(y))

    def winfo_screenwidth(self):
        return environment["width"]

    def winfo_screenheight(self):
        return environment["height"]

    def winfo_x(self):
        return self.location[0] if self.location else 100

    def winfo_y(self):
        return self.location[1] if self.location else 100

    def withdraw(self):
        self.visible = False

    def deiconify(self):
        self.visible = True

    lift = deiconify

    def protocol(self, name, callback):
        if name == "WM_DELETE_WINDOW":
            self.close_enabled = False

    def resizable(self, x, y):
        self.maximize = bool(x or y)

    def overrideredirect(self, enabled):
        self.frame = not enabled

    def attributes(self, name, value):
        if name == "-alpha":
            self.opacity = value

    def winfo_exists(self):
        return self.alive

    def destroy(self):
        self.alive = False


Toplevel = Tk


class Entry(Widget):
    def __init__(self, parent, **options):
        super().__init__(parent, **options)
        self.value = ""

    def get(self):
        return self.value

    def insert(self, index, value):
        self.value = value

    def delete(self, start, end):
        self.value = ""


class Button(Widget):
    def __init__(self, parent, text, command):
        super().__init__(parent, text=text)
        self.command = command


class Canvas(Widget):
    def __init__(self, parent, **options):
        super().__init__(parent, **options)
        self.items = []
        self.clicks = {}

    def delete(self, tag):
        self.items.clear()
        self.clicks.clear()

    def add(self, kind, coords, style):
        self.items.append([kind, coords, style])
        return len(self.items) - 1

    def create_polygon(self, *coords, **style):
        return self.add("polygon", coords, style)

    def create_text(self, *coords, **style):
        return self.add("text", coords, style)

    def create_rectangle(self, *coords, **style):
        return self.add("rectangle", coords, style)

    def create_image(self, *coords, **style):
        return self.add("image", coords, style)

    def tag_bind(self, item, event, callback):
        self.clicks[item] = callback


def publish(runtime):
    ids = set()
    for win, opts, state in runtime.windows:
        identifier = state["id"]
        ids.add(identifier)
        controls = []
        for element in state["elements"]:
            widget = element["payload"].get("widget")
            if widget:
                controls.append(dict(id=element["local_id"], kind=element["kind"],
                                     visible=widget.visible, style=widget.style, position=widget.position,
                                     value=getattr(widget, "value", "")))
        frame = dict(id=identifier, title=win.caption, size=win.size, pos=win.location,
                     visible=win.visible, framed=win.frame, opacity=win.opacity,
                     close=win.close_enabled, maximize=win.maximize,
                     minimize=bool(runtime._value(opts.get("windowminimize", "true"))),
                     items=state["canvas"].items, controls=controls)
        serialized = json.dumps(frame, default=str)
        if last_frames.get(identifier) != serialized:
            last_frames[identifier] = serialized
            rmySend("frame", serialized)
    for identifier in last_frames.keys() - ids:
        del last_frames[identifier]
        send("destroy", identifier)


def input_event(runtime, event):
    target = runtime._window_by_id(event["id"])
    if not target:
        return
    win, opts, state = target
    name = event["name"]
    if name == "close":
        runtime._destroy_window(state["id"])
        return
    canvas = state["canvas"]
    args = SimpleNamespace(**event)
    if name == "<KeyPress>":
        win.bindings[name](args)
    elif name in canvas.bindings:
        if name == "<ButtonPress-1>":
            win.location = (event["left"], event["top"])
        canvas.bindings[name](args)
        if name == "<ButtonPress-1>" and event.get("item") in canvas.clicks:
            canvas.clicks[event["item"]](args)
    elif "control" in event:
        widget = state["elements"][event["control"]]["payload"]["widget"]
        if name == "click":
            widget.command()
        else:
            widget.value = event["value"]
            if name in widget.bindings:
                widget.bindings[name](args)


def advance(runtime, user_input=False):
    global next_frame
    now = time.monotonic()
    for timer in list(runtime._timers):
        if timer.due <= now:
            timer.cancel()
            timer.callback()
    animated = bool(runtime.windows and (runtime.update_blocks or any(state.get("show") for _, _, state in runtime.windows)))
    if runtime.exit_code is None and runtime.windows:
        if animated and now >= next_frame:
            runtime._refresh_windows()
            next_frame = time.monotonic() + 0.1
        elif user_input and not animated:
            runtime._refresh_windows()
    publish(runtime)
    if runtime.exit_code is not None or not (runtime.windows or runtime._timers):
        return -1
    delays = [max(1, (timer.due - now) * 1000) for timer in runtime._timers]
    if animated:
        delays.append(max(1, (next_frame - time.monotonic()) * 1000))
    return min(delays, default=0)
