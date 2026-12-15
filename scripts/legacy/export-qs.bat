@echo off
REM Read-only export of the legacy Quick Systems database "account" (CR-LOCAL-DB-01).
REM Runs on the client PC. Writes only into D:\azzam-export. Never modifies the database.
chcp 65001 > nul
set DB=account
set OUT=D:\azzam-export
if not exist "%OUT%" mkdir "%OUT%"
set LOG=%OUT%\export-log.txt
echo Export started %DATE% %TIME% > "%LOG%"

REM Find a SQL Server instance that holds the database (default, then named instances).
set SRV=.
call :probe && goto found
set SRV=.\SQLEXPRESS
call :probe && goto found
for /f "tokens=3" %%I in ('reg query "HKLM\SOFTWARE\Microsoft\Microsoft SQL Server" /v InstalledInstances 2^>nul ^| find "REG_MULTI_SZ"') do set SRV=.\%%I
call :probe && goto found
echo ERROR: no SQL Server instance with database %DB% reachable with Windows auth >> "%LOG%"
echo FAILED - see %LOG%
pause
exit /b 1

:probe
sqlcmd -S %SRV% -E -d %DB% -h -1 -b -Q "SET NOCOUNT ON; SELECT 1" > nul 2>&1
exit /b %ERRORLEVEL%

:found
echo Server: %SRV% >> "%LOG%"

REM Table list and column metadata (UTF-16 so Arabic survives).
sqlcmd -S %SRV% -E -d %DB% -u -h -1 -W -s "	" -o "%OUT%\_tables.txt" -Q "SET NOCOUNT ON; SELECT TABLE_SCHEMA + '.' + TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE='BASE TABLE' ORDER BY 1"
sqlcmd -S %SRV% -E -d %DB% -u -W -s "	" -o "%OUT%\_columns.tsv" -Q "SET NOCOUNT ON; SELECT TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION"
sqlcmd -S %SRV% -E -d %DB% -u -W -s "	" -o "%OUT%\_rowcounts.tsv" -Q "SET NOCOUNT ON; SELECT s.name + '.' + t.name, SUM(p.rows) FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0,1) GROUP BY s.name, t.name ORDER BY 1"

REM One UTF-16 file per table. Unusual terminators so notes with tabs/newlines stay intact.
for /f "usebackq delims=" %%T in (`type "%OUT%\_tables.txt"`) do (
  bcp "%DB%.%%T" out "%OUT%\%%T.dat" -w -t "|~|" -r "|#|\n" -T -S %SRV% >> "%LOG%" 2>&1
)

echo Export finished %DATE% %TIME% >> "%LOG%"
echo DONE - files are in %OUT%
pause
