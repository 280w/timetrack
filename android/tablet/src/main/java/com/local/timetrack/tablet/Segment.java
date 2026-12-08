package com.local.timetrack.tablet;

public final class Segment {
    public final String id;
    public final long start;
    public final long end;
    public final String app;
    public final String title;
    public final String url;

    public Segment(String id, long start, long end, String app, String title, String url) {
        this.id = id;
        this.start = start;
        this.end = end;
        this.app = app;
        this.title = title;
        this.url = url;
    }

    public long durationMs() {
        return Math.max(0, end - start);
    }
}
