import sqlite3

# الاتصال بقاعدة البيانات (سيتم إنشاؤها تلقائيًا إذا لم تكن موجودة)
conn = sqlite3.connect("shamela_law.db")

# قراءة ملف schema.sql وتنفيذه
with open("schema.sql", "r", encoding="utf-8") as f:
    sql_script = f.read()

conn.executescript(sql_script)
conn.commit()
conn.close()

print("تم إنشاء قاعدة البيانات shamela_law.db بنجاح!")