package com.local.timetrack;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import java.util.ArrayList;
import java.util.List;

public final class LocalDb extends SQLiteOpenHelper {
    private static final String NAME = "timetrack.db";
    private static final int VERSION = 1;

    public LocalDb(Context context) {
        super(context, NAME, null, VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE segments (" +
                "id TEXT PRIMARY KEY," +
                "start_ms INTEGER NOT NULL," +
                "end_ms INTEGER NOT NULL," +
                "app TEXT NOT NULL," +
                "title TEXT NOT NULL," +
                "url TEXT NOT NULL," +
                "synced INTEGER NOT NULL DEFAULT 0)");
        db.execSQL("CREATE INDEX idx_segments_start ON segments(start_ms)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        db.execSQL("DROP TABLE IF EXISTS segments");
        onCreate(db);
    }

    public void replaceRange(List<Segment> segments, long fromMs) {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            db.delete("segments", "start_ms >= ?", new String[]{String.valueOf(fromMs)});
            for (Segment segment : segments) {
                ContentValues values = new ContentValues();
                values.put("id", segment.id);
                values.put("start_ms", segment.start);
                values.put("end_ms", segment.end);
                values.put("app", segment.app);
                values.put("title", segment.title);
                values.put("url", segment.url);
                values.put("synced", 0);
                db.insertWithOnConflict("segments", null, values, SQLiteDatabase.CONFLICT_REPLACE);
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    public List<Segment> unsynced() {
        List<Segment> result = new ArrayList<>();
        SQLiteDatabase db = getReadableDatabase();
        Cursor cursor = db.query("segments",
                new String[]{"id", "start_ms", "end_ms", "app", "title", "url"},
                "synced = 0", null, null, null, "start_ms ASC");
        try {
            while (cursor.moveToNext()) {
                result.add(new Segment(
                        cursor.getString(0),
                        cursor.getLong(1),
                        cursor.getLong(2),
                        cursor.getString(3),
                        cursor.getString(4),
                        cursor.getString(5)));
            }
        } finally {
            cursor.close();
        }
        return result;
    }

    public int countUnsynced() {
        SQLiteDatabase db = getReadableDatabase();
        Cursor cursor = db.rawQuery("SELECT COUNT(*) FROM segments WHERE synced = 0", null);
        try {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        } finally {
            cursor.close();
        }
    }

    public void markSynced(List<String> ids) {
        if (ids.isEmpty()) return;
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            ContentValues values = new ContentValues();
            values.put("synced", 1);
            for (String id : ids) {
                db.update("segments", values, "id = ?", new String[]{id});
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    public void prune(long beforeMs) {
        getWritableDatabase().delete("segments", "start_ms < ?", new String[]{String.valueOf(beforeMs)});
    }
}
