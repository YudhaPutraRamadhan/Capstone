-- Normalize legacy codes without changing division IDs or existing archive numbers.
LOCK TABLE divisions IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
    division record;
    base_code text;
    candidate text;
    suffix text;
    attempt integer;
    remainder integer;
BEGIN
    FOR division IN
        SELECT id, code
        FROM divisions
        WHERE code COLLATE "C" !~ '^[A-Z]{2,10}$'
        ORDER BY id
    LOOP
        base_code := regexp_replace(upper(division.code COLLATE "C"), '[^A-Z]', '', 'g');
        base_code := CASE base_code
            WHEN '' THEN 'DIV'
            WHEN 'SEKRETARIAT' THEN 'SEK'
            ELSE left(base_code, 10)
        END;
        candidate := base_code;
        attempt := 0;

        -- Keep existing valid codes. Try alphabetic suffixes A to Z, then AA, AB, etc.
        WHILE length(candidate) < 2 OR EXISTS (
            SELECT 1 FROM divisions WHERE code = candidate AND id <> division.id
        ) LOOP
            attempt := attempt + 1;
            remainder := attempt;
            suffix := '';
            WHILE remainder > 0 LOOP
                remainder := remainder - 1;
                suffix := chr(ascii('A') + remainder % 26) || suffix;
                remainder := remainder / 26;
            END LOOP;
            candidate := left(base_code, 10 - length(suffix)) || suffix;
        END LOOP;

        UPDATE divisions SET code = candidate WHERE id = division.id;
    END LOOP;
END $$;

ALTER TABLE divisions ADD CONSTRAINT divisions_code_letters_check
    CHECK (code COLLATE "C" ~ '^[A-Z]{2,10}$');
