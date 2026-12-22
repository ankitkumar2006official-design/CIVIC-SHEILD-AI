import React, { createContext, useContext, useState } from 'react';

const DemoContext = createContext(null);

export const DemoProvider = ({ children }) => {
  const [includeDemo, setIncludeDemo] = useState(true);
  return (
    <DemoContext.Provider value={{ includeDemo, setIncludeDemo }}>
      {children}
    </DemoContext.Provider>
  );
};

export const useDemo = () => useContext(DemoContext);
