import { useEffect, useRef, useState } from "react";
import "./index.css";

const PAGE_SIZE = 30;

function useDebounced(value, delay) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

function HeaderCell({ label, sortKey, sort, onSort }) {
  const active = sort.key === sortKey;
  return (
    <div className="headerCell" onClick={() => onSort(sortKey)}>
      {label} {active ? (sort.dir === "asc" ? "↑" : "↓") : ""}
    </div>
  );
}

function formatDate(ts) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CustomersTable() {
  const workerRef = useRef(null);
  const [sort, setSort] = useState({ key: "name", dir: "asc" });
  const [total, setTotal] = useState(0);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const viewportRef = useRef(null);
  const [open, setOpen] = useState(false);

  const [input, setInput] = useState("");
  const debounced = useDebounced(input, 250);

  useEffect(() => {
    workerRef.current = new Worker(
      new URL("./customerWorker.js", import.meta.url),
      { type: "module" }
    );
    const w = workerRef.current;
    w.onmessage = (ev) => {
      if (ev.data?.type === "result") {
        const { total, rows, page } = ev.data.payload;
        if (page === 0) setRows(rows);
        else setRows((r) => r.concat(rows));
        setTotal(total);
        setHasMore((page + 1) * PAGE_SIZE < total);
      }
    };
    // initial load
    w.postMessage({
      type: "compute",
      payload: { query: "", sort, page: 0, pageSize: PAGE_SIZE },
    });
    return () => {
      w.terminate();
    };
  }, []);

  useEffect(() => {
    if (!workerRef.current) return;
    setPage(0);
    setHasMore(true);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
    workerRef.current.postMessage({
      type: "compute",
      payload: { query: debounced, sort, page: 0, pageSize: PAGE_SIZE },
    });
  }, [debounced]);

  useEffect(() => {
    if (!workerRef.current) return;
    setPage(0);
    setHasMore(true);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
    workerRef.current.postMessage({
      type: "compute",
      payload: { query: debounced, sort, page: 0, pageSize: PAGE_SIZE },
    });
  }, [sort]);

  const onScroll = (e) => {
    const el = e.currentTarget;
    if (!hasMore || !workerRef.current) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 200) {
      const next = page + 1;
      workerRef.current.postMessage({
        type: "compute",
        payload: { query: debounced, sort, page: next, pageSize: PAGE_SIZE },
      });
      setPage(next);
    }
  };

  const onSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  return (
    <>
      <div className="topbar">
        <div className="topbarInner">
          <img
            className="brandLogo"
            src="/logo-doubtick.png"
            alt="DoubleTick"
          />
        </div>
      </div>
      <div className="container">
        <div className="headerBar">
          <div className="title">All Customers</div>
          <span className="badge">{total.toLocaleString()}</span>
        </div>
        <div className="toolbar">
          <input
            className="searchInput"
            placeholder="Search Customers"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <div className="dropdown">
            <button className="button" onClick={() => setOpen((v) => !v)}>
              Add Filters
            </button>
            {open && (
              <div className="menu">
                <div className="menuItem">Filter 1</div>
                <div className="menuItem">Filter 2</div>
                <div className="menuItem">Filter 3</div>
                <div className="menuItem">Filter 4</div>
              </div>
            )}
          </div>
        </div>
        <div className="tableWrap">
          <div className="tableHeader row">
            <div className="headerCell"></div>
            <HeaderCell
              label="Customer"
              sortKey="name"
              sort={sort}
              onSort={onSort}
            />
            <HeaderCell
              label="Score"
              sortKey="score"
              sort={sort}
              onSort={onSort}
            />
            <HeaderCell
              label="Email"
              sortKey="email"
              sort={sort}
              onSort={onSort}
            />
            <HeaderCell
              label="Phone"
              sortKey="phone"
              sort={sort}
              onSort={onSort}
            />
            <HeaderCell
              label="Last message sent at"
              sortKey="lastMessageAt"
              sort={sort}
              onSort={onSort}
            />
            <HeaderCell
              label="Added by"
              sortKey="addedBy"
              sort={sort}
              onSort={onSort}
            />
          </div>
          <div className="viewport" ref={viewportRef} onScroll={onScroll}>
            {rows.map((c) => (
              <div className="row rowItem" key={c.id}>
                <div className="cell">
                  <input type="checkbox" />
                </div>
                <div className="cell nameCell">
                  <img className="avatar" src={c.avatar} alt="" />{" "}
                  <div>
                    <div>{c.name}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>
                      {c.phone}
                    </div>
                  </div>
                </div>
                <div className="cell">{c.score}</div>
                <div className="cell">{c.email}</div>
                <div className="cell">{c.phone}</div>
                <div className="cell">{formatDate(c.lastMessageAt)}</div>
                <div className="cell">{c.addedBy}</div>
              </div>
            ))}
            {hasMore ? null : (
              <div
                className="cell"
                style={{ textAlign: "center", padding: 16 }}
              >
                End of results
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default function App() {
  return <CustomersTable />;
}
